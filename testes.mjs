// Suíte de verificação da Agenda Estrelinha.
//
// Existe porque a v1 foi publicada sem nunca ter sido clicada de verdade —
// só uma captura de tela, que não aperta botão nenhum. Aqui a interface é
// dirigida de verdade (clique, digite, recarregue) em dois ambientes,
// porque o defeito mais grave da v1 só aparecia em um deles:
//
//   A) arquivo aberto direto do disco (file://)      -- sem qualquer wrapper
//   B) como se estivesse dentro do artifact          -- wrapper + window.claude simulado
//   C) variante de B com localStorage quebrado        -- testa o aviso de "não está salvando"
//
// Uso:  node testes.mjs
//
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const AGENDA_HTML = readFileSync(path.join(AQUI, "agenda.html"), "utf8");

// -- monta a variante "B": mesmo HTML, dentro do esqueleto que o artifact
// injeta de verdade (reset + [hidden]!important) e com window.claude.use("db")
// simulado por um mock em memória, para exercitar o caminho de sincronização.
const RESET_ARTIFACT = `<style>*,*::before,*::after{box-sizing:border-box}html{color-scheme:light dark}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style>`;
const MOCK_CLAUDE = `<script>
  window.__mockStore = {};
  window.__mockListeners = {};
  window.claude = {
    use: function(nome){
      if (nome !== "db") return Promise.resolve(null);
      return Promise.resolve({
        doc: function(caminho){
          return {
            id: caminho.split("/").pop(),
            path: caminho,
            set: function(dados){
              window.__mockStore[caminho] = JSON.parse(JSON.stringify(dados));
              (window.__mockListeners[caminho]||[]).forEach(function(fn){
                var d = window.__mockStore[caminho];
                setTimeout(function(){ fn({exists:true,data:function(){return d;},metadata:{fromCache:false,hasPendingWrites:false}}); }, 0);
              });
              return Promise.resolve();
            },
            get: function(){
              var d = window.__mockStore[caminho];
              return Promise.resolve(d ? {exists:true,data:function(){return d;}} : {exists:false,data:function(){return undefined;}});
            },
            onSnapshot: function(next, _err){
              window.__mockListeners[caminho] = window.__mockListeners[caminho] || [];
              window.__mockListeners[caminho].push(next);
              var d = window.__mockStore[caminho];
              setTimeout(function(){
                next(d ? {exists:true,data:function(){return d;},metadata:{fromCache:false,hasPendingWrites:false}}
                       : {exists:false,data:function(){return undefined;},metadata:{fromCache:false,hasPendingWrites:false}});
              }, 0);
              return function(){};
            }
          };
        }
      });
    }
  };
</script>`;

const HTML_B = `<!doctype html><html><head><meta charset="utf-8">${RESET_ARTIFACT}${MOCK_CLAUDE}</head><body>${AGENDA_HTML}</body></html>`;

const DIR = mkdtempSync(path.join(tmpdir(), "agenda-teste-"));
const CAMINHO_A = path.join(DIR, "cru.html");                 // ambiente A: sem wrapper nenhum
writeFileSync(CAMINHO_A, `<!doctype html><html><head><meta charset="utf-8"></head><body>${AGENDA_HTML}</body></html>`);
const CAMINHO_B = path.join(DIR, "artifact.html");             // ambiente B: como no artifact, com mock de nuvem
writeFileSync(CAMINHO_B, HTML_B);

const IGNORAR_CONSOLE = [/fonts\.googleapis/, /ERR_CONNECTION_RESET/, /ERR_INTERNET_DISCONNECTED/, /net::ERR_/];

let total = 0, falhas = 0;
function relatar(nome, ok, detalhe){
  total++;
  if (!ok) falhas++;
  console.log((ok ? "  OK  " : "FALHA ") + nome + (detalhe ? " — " + detalhe : ""));
}

async function abrir(browser, caminho, { quebrarStorage = false } = {}){
  const contexto = await browser.newContext();
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on("pageerror", e => erros.push(String(e.message || e)));
  pagina.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  pagina.on("dialog", async d => { erros.push("DIALOG INESPERADO: " + d.message()); await d.dismiss(); });
  if (quebrarStorage){
    await pagina.addInitScript(() => {
      Storage.prototype.setItem = function(){ throw new Error("quota simulada"); };
    });
  }
  await pagina.goto("file://" + caminho);
  await pagina.waitForTimeout(250); // primeira pintura + tentativa de ligar a nuvem
  return { pagina, contexto, erros: () => erros.filter(t => !IGNORAR_CONSOLE.some(rx => rx.test(t))) };
}

async function limpezaInicial(pagina){
  // remove os exemplos pra cada bloco de testes partir de um estado conhecido
  if (await pagina.isVisible("#limpar-tudo")){
    pagina.once("dialog", d => d.dismiss());
    await pagina.click("#limpar-tudo");
    await pagina.waitForTimeout(100);
  }
}

// ---------- ambiente A: arquivo cru ----------
async function testarAmbiente(browser, caminho, nomeAmbiente){
  console.log("\n== " + nomeAmbiente + " ==");
  const { pagina, contexto, erros } = await abrir(browser, caminho);

  // 1) o overlay do modo foco não pode estar cobrindo a tela, e um clique comum tem que funcionar
  const focoVisivel = await pagina.isVisible("#foco");
  relatar("[1] overlay de foco escondido ao carregar", focoVisivel === false);

  const somAntes = await pagina.getAttribute("#btn-som", "aria-pressed");
  await pagina.click("#btn-som");
  const somDepois = await pagina.getAttribute("#btn-som", "aria-pressed");
  relatar("[1b] um clique normal responde (prova que nada invisível está por cima)", somAntes !== somDepois);
  await pagina.click("#btn-som"); // devolve ao estado original

  await limpezaInicial(pagina);

  // cria uma missão simples com um passo pra usar nos testes seguintes
  await pagina.fill("#nova-titulo", "Missão de teste");
  await pagina.click("#nova-add");
  const primeiroCartao = pagina.locator(".missao").first();
  await primeiroCartao.locator('input[data-novo-passo]').fill("Primeiro passo pequeno");
  await primeiroCartao.locator('.tamanhos button[title="rapidinho"]').click();
  await primeiroCartao.locator('button:has-text("+ Passo")').click();
  await pagina.waitForTimeout(50);

  // [5] clicar no tamanho não pode apagar o texto já digitado
  await primeiroCartao.locator('input[data-novo-passo]').fill("Segundo passo, não pode sumir");
  await primeiroCartao.locator('.tamanhos button[title="bloco"]').click();
  const textoSobrevivente = await primeiroCartao.locator('input[data-novo-passo]').inputValue();
  relatar("[5] texto digitado sobrevive ao clicar no tamanho do passo", textoSobrevivente === "Segundo passo, não pode sumir");
  await primeiroCartao.locator('button:has-text("+ Passo")').click();
  await pagina.waitForTimeout(50);
  const passoBlocoMin = await primeiroCartao.locator(".passo", { hasText: "Segundo passo" }).locator(".min").innerText();
  relatar("[5b] o passo novo usa o tamanho selecionado (15m)", passoBlocoMin.trim() === "15m");

  // [2] marcar um passo como feito: estrela some da contagem "min", contador do dia sobe
  const contadorAntes = await pagina.locator("#hud-estrelas").innerText();
  await primeiroCartao.locator(".passo").first().locator(".caixa").click();
  await pagina.waitForTimeout(150);
  const feitoAgora = await primeiroCartao.locator(".passo").first().evaluate(el => el.classList.contains("feito"));
  const contadorDepois = await pagina.locator("#hud-estrelas").innerText();
  relatar("[2] marcar passo como feito funciona (classe .feito aplicada)", feitoAgora === true);
  relatar("[2b] a colheita do dia sobe", Number(contadorDepois) === Number(contadorAntes) + 1);

  // [6] a 4ª missão do dia tem que aparecer em "Hoje", não sumir numa gaveta fechada
  for (const titulo of ["Missão 2", "Missão 3", "Missão 4"]){
    await pagina.fill("#nova-titulo", titulo);
    await pagina.click("#nova-add");
    await pagina.waitForTimeout(30);
  }
  const missao4Visivel = await pagina.locator(".missoes .missao h3", { hasText: "Missão 4" }).isVisible();
  relatar("[6] a 4ª missão do dia aparece em Hoje (não é escondida)", missao4Visivel === true);

  // [7] apagar missão com passos: some da tela + barra de desfazer + desfazer restaura
  // (localiza por texto, não por posição: as 3 missões criadas acima entraram na
  // frente da lista, então "primeiroCartao" já não é mais o primeiro cartão do DOM)
  const cartaoDeTeste = () => pagina.locator(".missao", { hasText: "Missão de teste" });
  const totalAntesApagar = await pagina.locator(".missoes .missao").count();
  await cartaoDeTeste().locator('[data-del-missao]').click();
  await pagina.waitForTimeout(100);
  const semDialogo = erros().filter(e => e.includes("DIALOG")).length === 0;
  relatar("[8] apagar não depende de nenhum diálogo do navegador", semDialogo);
  const totalDepoisApagar = await pagina.locator(".missoes .missao").count();
  const barraVisivel = await pagina.isVisible("#desfazer");
  relatar("[7] apagar missão remove o cartão e mostra a barra de desfazer", totalDepoisApagar === totalAntesApagar - 1 && barraVisivel);
  await pagina.click("#desfazer-btn");
  await pagina.waitForTimeout(100);
  const totalAposDesfazer = await pagina.locator(".missoes .missao").count();
  relatar("[7b] desfazer restaura a missão apagada", totalAposDesfazer === totalAntesApagar);

  // [3] recarregar preserva o estado
  await pagina.reload();
  await pagina.waitForTimeout(300);
  const totalAposRecarregar = await pagina.locator(".missoes .missao").count();
  relatar("[3] o estado sobrevive a um recarregamento da página", totalAposRecarregar === totalAntesApagar);

  // [9] modo foco: abre, conta, Feito marca o passo, Escape fecha
  // o botão que abre o foco só existe no painel Agora (não no cartão da missão) —
  // "Missão de teste" tem um passo pendente ("Segundo passo, não pode sumir"),
  // e como as outras 3 missões criadas não têm nenhum passo, é o único candidato
  await pagina.locator("#agora [data-focar]").first().click();
  await pagina.waitForTimeout(50);
  const focoAberto = await pagina.isVisible("#foco");
  const numInicial = await pagina.locator("#foco-num").innerText();
  await pagina.waitForTimeout(2200);
  const numDepois = await pagina.locator("#foco-num").innerText();
  relatar("[9] modo foco abre e o relógio conta (mudou em ~2s)", focoAberto === true && numInicial !== numDepois);
  await pagina.keyboard.press("Escape");
  await pagina.waitForTimeout(80);
  const focoFechadoComEsc = await pagina.isVisible("#foco");
  relatar("[9b] Esc fecha o modo foco", focoFechadoComEsc === false);
  await pagina.locator("#agora [data-focar]").first().click();
  await pagina.waitForTimeout(50);
  await pagina.click("#foco-feito");
  await pagina.waitForTimeout(150);
  const focoFechadoAposFeito = await pagina.isVisible("#foco");
  relatar("[9c] “Feito” no modo foco marca o passo e fecha a tela", focoFechadoAposFeito === false);

  // [8b] apagar tudo não usa confirm() e limpa mesmo assim
  await pagina.click("#limpar-tudo");
  await pagina.waitForTimeout(100);
  const semMissoesAposLimpar = await pagina.locator(".missoes .missao").count();
  relatar("[8b] “Apagar tudo” funciona sem depender de confirm()", semMissoesAposLimpar === 0);

  return { pagina, contexto, erros };
}

// ---------- ambiente C: localStorage quebrado ----------
async function testarStorageQuebrado(browser){
  console.log("\n== C) localStorage indisponível ==");
  const { pagina, contexto, erros } = await abrir(browser, CAMINHO_A, { quebrarStorage: true });
  await pagina.waitForTimeout(200);
  const texto = await pagina.locator("#status-salvamento .txt").innerText();
  relatar("[4] aviso aparece quando não consegue salvar em lugar nenhum", /não está salvando/i.test(texto));
  await contexto.close();
}

// ---------- prazos, receitas, entregas, migração (ambiente B, com nuvem simulada) ----------
async function testarCamadaJuridica(browser){
  console.log("\n== D) prazos, receitas, entregas (ambiente B) ==");
  const { pagina, contexto, erros } = await abrir(browser, CAMINHO_B);
  await limpezaInicial(pagina);

  // status de nuvem sincronizada
  await pagina.waitForTimeout(300);
  const statusNuvem = await pagina.locator("#status-salvamento .txt").innerText();
  relatar("[extra] status mostra sincronização com a conta no ambiente com nuvem", /salvo na conta/i.test(statusNuvem));

  // [11] receita gera os passos certos, na ordem certa, com a dica da skill certa
  await pagina.click("#receita-abrir");
  await pagina.click('[data-usar-receita="parametrizacao"]');
  await pagina.waitForTimeout(100);
  const cartaoReceita = pagina.locator(".missao").first();
  const textosPassos = await cartaoReceita.locator(".passo-txt").allInnerTexts();
  const esperado = [
    "Mapear as folhas: sentença, embargos, acórdão",
    "Extrair os parâmetros da decisão",
    "Conferir os parâmetros item a item",
    "Entregar o documento de parametrização"
  ];
  relatar("[11] receita “Parametrização de cálculo” gera os 4 passos, na ordem certa", JSON.stringify(textosPassos) === JSON.stringify(esperado));
  const dica = await cartaoReceita.locator(".dica-passo").first().innerText();
  relatar("[11b] o passo certo mostra a dica da skill certa", dica.includes("parametrizacao-calculo-trabalhista"));
  // .tag-frente é estilizado com text-transform:uppercase — innerText() reflete o
  // CSS renderizado ("CALCULISTA"), por isso a comparação é case-insensitive aqui
  const tagFrente = await cartaoReceita.locator(".tag-frente").innerText();
  relatar("[11c] a receita marca a frente certa (Calculista)", tagFrente.trim().toLowerCase() === "calculista");

  // [10] prazo: definir data de hoje deve virar estado "vence" (vermelho)
  // missão de frente jurídica já nasce com <details open> — só clica se estiver fechado
  const detalhesReceita = cartaoReceita.locator(".m-detalhes");
  if (!(await detalhesReceita.evaluate(el => el.open))){
    await detalhesReceita.locator("summary").click();
  }
  const hojeISO = new Date().toISOString().slice(0,10);
  await cartaoReceita.locator('input[data-prazo]').fill(hojeISO);
  await cartaoReceita.locator('input[data-prazo]').dispatchEvent("change");
  await pagina.waitForTimeout(100);
  const chipEstado = await cartaoReceita.locator(".m-radar-chip").innerText();
  relatar("[10] prazo hoje vira estado “vence” no cartão", chipEstado.includes("Vence"));
  const radarTexto = await pagina.locator("#radar-corpo").innerText();
  relatar("[10b] o mesmo prazo aparece no radar do topo", radarTexto.includes("Parametrização"));
  const largadaTexto = await pagina.locator("#largada").innerText();
  relatar("[10c] a largada do dia menciona o prazo urgente", /Parametrização|vencendo/i.test(largadaTexto));

  // prazo distante -> estado calmo "radar"
  const futuro = new Date(); futuro.setDate(futuro.getDate() + 20);
  await cartaoReceita.locator('input[data-prazo]').fill(futuro.toISOString().slice(0,10));
  await cartaoReceita.locator('input[data-prazo]').dispatchEvent("change");
  await pagina.waitForTimeout(100);
  const chipEstado2 = await cartaoReceita.locator(".m-radar-chip").innerText();
  relatar("[10d] prazo 20 dias à frente vira estado calmo “No radar”", chipEstado2.includes("radar"));

  // [12] concluir uma missão do tipo "entrega" registra no fechamento do mês
  await pagina.click("#receita-abrir");
  await pagina.click('[data-usar-receita="calculo-entrega"]');
  await pagina.waitForTimeout(100);
  const cartaoEntrega = pagina.locator(".missao").first();
  const nPassos = await cartaoEntrega.locator(".passo").count();
  // cada clique reconstrói o HTML da lista (a ordem não muda, só o estado "feito"),
  // então usa nth(i) fixo — .first() repetido clicaria sempre no mesmo item e o
  // desmarcaria de volta, em vez de avançar pelos demais
  for (let i = 0; i < nPassos; i++){
    await cartaoEntrega.locator(".passo").nth(i).locator(".caixa").click();
    await pagina.waitForTimeout(60);
  }
  await pagina.waitForTimeout(200);
  const fechamentoTexto = await pagina.locator("#fechamento-corpo").innerText();
  relatar("[12] concluir missão “registra entrega” aparece no fechamento do mês", fechamentoTexto.includes("LB — Leme Bevandick") && fechamentoTexto.includes("Cálculo e entrega"));

  await contexto.close();
  return erros();
}

// ---------- migração de dados antigos (formato v1, sem os campos novos) ----------
async function testarMigracao(browser){
  console.log("\n== E) migração de um backup salvo pela versão anterior ==");
  const contexto = await browser.newContext();
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on("pageerror", e => erros.push(String(e.message || e)));
  pagina.on("console", m => { if (m.type() === "error") erros.push(m.text()); });

  const estadoAntigo = {
    missoes: [{
      id: "m1", titulo: "Missão da versão antiga", emoji: "🧾", cor: 0, status: "hoje", criadaEm: Date.now(),
      passos: [
        { id: "p1", texto: "Passo já feito antes", min: 5, feito: true, feitoEm: Date.now() },
        { id: "p2", texto: "Passo pendente", min: 15, feito: false }
      ]
      // repare: SEM frente, cliente, prazo, diasAntes, registraEntrega — exatamente como o v1 salvava
    }],
    inbox: [], xp: 40, dias: {}, serie: 1, ultimoDia: "", pique: "alto", som: true, semeado: true, rev: 3
    // repare: SEM entregas, SEM rituais — também não existiam no v1
  };

  await pagina.goto("file://" + CAMINHO_A);
  await pagina.evaluate((dados) => {
    localStorage.setItem("agenda-estrelinha-v1", JSON.stringify(dados));
  }, estadoAntigo);
  await pagina.reload();
  await pagina.waitForTimeout(300);

  const tituloVisivel = await pagina.locator(".missao h3", { hasText: "Missão da versão antiga" }).isVisible();
  relatar("[13] missão salva no formato antigo aparece depois de migrar", tituloVisivel);
  const passoFeitoOk = await pagina.locator(".passo.feito .passo-txt", { hasText: "Passo já feito antes" }).isVisible();
  relatar("[13b] o passo que já estava feito continua feito", passoFeitoOk);
  // abrir detalhes não pode quebrar mesmo sem os campos novos no backup antigo
  await pagina.locator(".missao").first().locator(".m-detalhes summary").click();
  const camposOk = await pagina.locator('input[data-dias-antes]').inputValue();
  relatar("[13c] campos novos (ex.: dias antes) recebem um padrão sensato (3)", camposOk === "3");

  await contexto.close();
  return erros.filter(t => !IGNORAR_CONSOLE.some(rx => rx.test(t)));
}

(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  let todosErros = [];

  const a = await testarAmbiente(browser, CAMINHO_A, "A) arquivo aberto direto do disco (file://, sem wrapper)");
  todosErros = todosErros.concat(a.erros().map(e => "[A] " + e));
  await a.contexto.close();

  const b = await testarAmbiente(browser, CAMINHO_B, "B) como dentro do artifact (wrapper + nuvem simulada)");
  todosErros = todosErros.concat(b.erros().map(e => "[B] " + e));
  await b.contexto.close();

  await testarStorageQuebrado(browser);

  const errosD = await testarCamadaJuridica(browser);
  todosErros = todosErros.concat(errosD.map(e => "[D] " + e));

  const errosE = await testarMigracao(browser);
  todosErros = todosErros.concat(errosE.map(e => "[E] " + e));

  relatar("[14] nenhum erro de console em nenhum dos fluxos", todosErros.length === 0, todosErros.length ? todosErros.join(" | ") : "");

  await browser.close();

  console.log("\n" + "-".repeat(50));
  console.log(total - falhas + " de " + total + " verificações passaram.");
  if (falhas > 0){
    console.log(falhas + " FALHARAM — não publicar antes de corrigir.");
    process.exit(1);
  } else {
    console.log("Tudo verde.");
    process.exit(0);
  }
})();
