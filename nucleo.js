/* ============================================================================
   Estação B12 — núcleo
   ----------------------------------------------------------------------------
   Camada de dados e de conta. Nenhuma tela mexe em localStorage direto: tudo
   passa por aqui. Trocar este arquivo por um que fale com o Supabase é o único
   passo para o app sair do aparelho e ir para a nuvem — o resto não muda.

   Traz também o cofre de cópias da regra Ti Artes: guarda sozinho, e tem as
   duas travas que impedem o vazio de comer o cheio.
   ========================================================================== */
var B12 = window.B12 || {};

/* ------------------------------------------------------------------ utilidades */
B12.brl = function (v, casas) {
  return 'R$ ' + Number(v||0).toLocaleString('pt-BR',
    { minimumFractionDigits: casas||0, maximumFractionDigits: casas||0 });
};
B12.n = function (v) { return Number(v||0).toLocaleString('pt-BR'); };
B12.pct = function (v) { return (v>0?'+':'') + (v*100).toFixed(1).replace('.',',') + '%'; };

/* data pelo relógio da parede, nunca por UTC (peça 10 da fórmula) */
B12.hoje = function () {
  var d = new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
};
B12.mesAtual = function () { return B12.hoje().slice(0,7); };
B12.mesMais = function (ym, n) {
  var p = ym.split('-').map(Number), d = new Date(p[0], p[1]-1+n, 1);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
};
B12.diaMais = function (iso, n) {
  var p = iso.split('-').map(Number), d = new Date(p[0], p[1]-1, p[2]+n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
};
B12.horaBR = function (iso) {
  if (!iso) return '';
  var d = new Date(iso); if (isNaN(d)) return '';
  return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
};
/* junta a data (AAAA-MM-DD) e a hora (HH:MM) do formulário num instante */
B12.instante = function (data, hora) {
  var p = (data || B12.hoje()).split('-').map(Number), h = (hora || '00:00').split(':').map(Number);
  return new Date(p[0], p[1]-1, p[2], h[0] || 0, h[1] || 0).toISOString();
};
B12.dataBR = function (iso) { if(!iso) return ''; var p=iso.split('-'); return p[2]+'/'+p[1]+'/'+p[0]; };
B12.MESNOME = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
B12.mesBR = function (ym) { var p=ym.split('-'); return B12.MESNOME[+p[1]-1]+'/'+p[0].slice(2); };

/* ============================================================ banco no aparelho */
var CHAVE = 'b12_dados_v1', COFRE = 'b12_cofre_v1';

/* O app nasce com dados de demonstração para a tela não ficar vazia numa
   apresentação. Eles NUNCA podem subir para a nuvem: lançamento falso
   misturado ao caixa de verdade é o pior estrago possível. A sincronia
   consulta esta função antes de enfileirar qualquer coisa. */
B12.ehDemo = function (x) {
  return !!(x && (x.demo || x.origem === 'demo' ||
    /^(rs-demo-|rs-app-demo-|pt-demo-|mn-demo-|cl-demo-|s\d+$|v\d+$|c\d+b?$|r[12]$)/.test(x.id || '')));
};

B12.DB = null;

function vazio() {
  return {
    versao: 1,
    reservas: [],        /* pedidas pelo turista */
    lancamentos: [],     /* entradas e saídas do financeiro */
    contas: [],          /* a pagar e a receber */
    saidas: [],          /* viagens programadas (operação) */
    clientes: [],        /* ficha de quem viaja: contato e histórico */
    patio: [],           /* carros no estacionamento: entrada e saída */
    manutencoes: [],     /* o que foi feito na embarcação */
    marinheiros: [],     /* quem pilota: ficha curta, escala vai por WhatsApp */
    ajustes: {
      produtos: B12.PRODUTOS,   /* o que o balcão vende enquanto a pessoa espera */
      metaMensal: 60000,
      reservaMinima: 45000,     /* PENDENTE: a regra é do cliente */
      saldoInicial: 38500,
      taxas: B12.TAXAS,
      regular: B12.REGULAR,
      diaria: B12.DIARIA,
      tabela: B12.TABELA,
      diariaEspecial: B12.DIARIA_ESPECIAL,  /* a tarifa combinada: o cliente NUNCA vê */
      antecedenciaHoras: 24,                /* a política da casa: reserva com 24 h de antecedência */
      descDinheiro: B12.DESC_DINHEIRO,   /* 0.05 = 5% de desconto no dinheiro */
      idadeCortesia: B12.IDADE_CORTESIA, /* criança até esta idade não paga */
      passeios: {},                      /* preço/duração/ativo por passeio, por cima de B12.PASSEIOS */
      passeiosExtras: [],                /* passeios que o dono criou no painel */
      precosConferidos: false,           /* vira true quando o dono salva os preços uma vez */
      mensagens: [],                     /* as mensagens que o próprio Dhalsin escreveu */
      mostrarPrecos: false,              /* o cliente vê valores? Começa DESLIGADO: o preço é
                                            combinado no WhatsApp até o Dhalsin liberar */
      /* os PINs NÃO ficam aqui: `ajustes` viaja para a nuvem e a equipe
         inteira lê essa tabela. A tranca do aparelho mora na chave
         `b12_pins` do localStorage — ver acesso.js. */
      grade: null,                /* null = usa B12.GRADE_PADRAO */
      patio: { regra: 'dia', tolerancia: 60, cobranca: 'saida' },
      fidelidade: null            /* null = usa B12.FIDELIDADE */
      /* regra: 'dia' = cada dia de calendário conta uma diária
                '24h' = uma diária a cada 24 horas desde a hora de entrada
         tolerancia: minutos de folga antes de contar a diária seguinte (só na regra 24h)
         cobranca: 'saida' = paga quando pega o carro · 'chegada' = paga ao deixar, pelo previsto */
    },
    semeado: false
  };
}

B12.carregar = function () {
  try { B12.DB = JSON.parse(localStorage.getItem(CHAVE)) || vazio(); }
  catch (e) { B12.DB = vazio(); }
  if (!B12.DB.ajustes) B12.DB.ajustes = vazio().ajustes;
  ['clientes','patio','manutencoes','lancamentos','contas','saidas','reservas'].forEach(function (k) {
    if (!Array.isArray(B12.DB[k])) B12.DB[k] = [];
  });
  if (!B12.DB.ajustes.patio) B12.DB.ajustes.patio = { regra: 'dia', tolerancia: 60, cobranca: 'saida' };
  /* preços que passaram a ser do dono: quem já tinha banco ganha os campos novos */
  var A = B12.DB.ajustes;
  if (A.descDinheiro == null) A.descDinheiro = B12.DESC_DINHEIRO;
  if (A.diariaEspecial == null) A.diariaEspecial = B12.DIARIA_ESPECIAL;
  /* 26/09/2026: o Dhalsin confirmou R$ 50 de balcão. Quem ainda está no meu
     palpite antigo (40, tirado da planilha) sobe para o oficial; quem já tinha
     escolhido um valor seu fica como está. */
  if (A.diaria === 40 && !A.precosConferidos) A.diaria = B12.DIARIA;
  if (A.antecedenciaHoras == null) A.antecedenciaHoras = 24;
  if (A.mostrarPrecos == null) A.mostrarPrecos = false;
  if (!Array.isArray(A.mensagens)) A.mensagens = [];
  if (A.idadeCortesia == null) A.idadeCortesia = B12.IDADE_CORTESIA;
  if (!A.passeios) A.passeios = {};
  if (!Array.isArray(A.passeiosExtras)) A.passeiosExtras = [];
  if (!A.tabela) A.tabela = JSON.parse(JSON.stringify(B12.TABELA));
  if (!A.taxas) A.taxas = JSON.parse(JSON.stringify(B12.TAXAS));
  if (!A.regular) A.regular = B12.REGULAR;
  if (!A.diaria) A.diaria = B12.DIARIA;
  if (A.fidelidade === undefined) A.fidelidade = null;
  /* 26/09/2026: o Dhalsin confirmou 20 lugares. Saída de grade que ainda está
     no número velho e não tem ninguém marcado ganha a capacidade certa. */
  if (A.capacidadeConferida !== B12.CAPACIDADE) {
    /* subir a lotação nunca tira lugar de ninguém: quem já está marcado cabe.
       Só o passado fica como foi, porque é histórico. */
    var hj = B12.hoje();
    B12.DB.saidas.forEach(function (s) {
      if (s.data >= hj && s.vagas < B12.CAPACIDADE) s.vagas = B12.CAPACIDADE;
    });
    if (A.grade && A.grade.vagas < B12.CAPACIDADE) A.grade.vagas = B12.CAPACIDADE;
    A.capacidadeConferida = B12.CAPACIDADE;
  }
  /* 05/10/2026: balcão com consumo e ficha de marinheiro. Quem já tinha o app
     instalado ganha as duas coisas sem perder nada do que já estava gravado. */
  if (!Array.isArray(B12.DB.marinheiros)) B12.DB.marinheiros = B12.MARINHEIROS.slice();
  if (!Array.isArray(B12.DB.tarefas)) B12.DB.tarefas = [];   /* 13/10: a agenda do Dhalsin */
  if (!Array.isArray(A.produtos) || !A.produtos.length) A.produtos = B12.PRODUTOS.slice();
  if (!A.sobre) A.sobre = JSON.parse(JSON.stringify(B12.SOBRE));
  /* 12/10/2026: missão e visão. Quem já tinha o app ganha as duas listas sem
     perder o texto nem os destaques que já estavam gravados. */
  if (!A.contador) A.contador = { nome: '', email: '', obs: '' };
  /* 24/11/2026: limpeza única do estrago da grade automática. Enquanto ela
     existiu, cada aparelho montava o mesmo dia por conta própria e a nuvem
     juntava tudo — ele viu doze saídas de ida onde eram seis. Roda uma vez
     por aparelho; depois a causa não existe mais. */
  if (!A.saidasLimpas) {
    try { if (B12.limparSaidasRepetidas) B12.limparSaidasRepetidas(); } catch (e) {}
    A.saidasLimpas = true;
  }
  /* 12/11/2026: o PIN sai de `ajustes` e vai para uma chave só dele neste
     aparelho (acesso.js). Aqui é onde o banco de quem já usava se limpa: na
     primeira abertura depois da atualização, o PIN muda de casa e a próxima
     sincronia sobe a linha de ajustes SEM senha — é assim que ela sai da
     nuvem. Sem o acesso.js carregado não há portão nenhum, e aí o campo sai
     mesmo assim: segredo não fica esperando. */
  var tinhaPin = !!A.pins;
  if (B12.pinsMigrar) B12.pinsMigrar(A); else delete A.pins;
  /* e o banco deste aparelho é regravado NA HORA: sem isto a senha continuaria
     em texto aberto dentro de b12_dados_v1 até alguém salvar outra coisa */
  if (tinhaPin) { try { localStorage.setItem(CHAVE, JSON.stringify(B12.DB)); } catch (e) {} }
  if (!A.sobre.google) A.sobre.google = JSON.parse(JSON.stringify(B12.SOBRE.google));
  if (!Array.isArray(A.sobre.google.destaques)) A.sobre.google.destaques = [];
  if (!Array.isArray(A.sobre.gastronomia)) A.sobre.gastronomia = [];
  if (!Array.isArray(A.sobre.missao)) A.sobre.missao = B12.SOBRE.missao.slice();
  if (!Array.isArray(A.sobre.visao))  A.sobre.visao  = B12.SOBRE.visao.slice();
  /* O modo demonstração enche a tela para apresentação. Quando o cliente
     começa a usar valendo, ele some e NUNCA volta — senão o Caixa mistura
     lançamento falso com dinheiro de verdade. Ver B12.sairDaDemo(). */
  /* 05/12/2026: quem manda é B12.DEMO_DE_FABRICA (config.js). Sem a chave,
     continua ligando como sempre — as cópias de demonstração não mudam. */
  if (A.demo === undefined) A.demo = (B12.DEMO_DE_FABRICA !== false);

  /* 05/12/2026 — O APARELHO QUE JÁ TINHA A DEMONSTRAÇÃO LIMPA SOZINHO.
     O Eugênio, na véspera de entregar: "deixa a versão valendo somente".
     Só desligar de fábrica não bastava: os celulares do Dhalsin e da Dália
     já tinham a demonstração gravada dentro deles, e nenhuma atualização de
     código apaga dado guardado no aparelho. Eles iam continuar vendo
     movimento inventado e achando que era versão velha.
     `sairDaDemo` tira SÓ o que está marcado como demonstração (B12.ehDemo):
     registro de verdade nunca entra nesse filtro. */
  if (B12.DEMO_DE_FABRICA === false && A.demo !== false) {
    try { B12.sairDaDemo(); } catch (e) {}
    A = B12.DB.ajustes;
  }

  if (A.demo) {
    if (!B12.DB.semeado) { B12.semear(); }
    else if (B12.DB.demoDia !== B12.hoje()) { B12.refrescarDemo(); }
  }
  return B12.DB;
};

B12.salvar = function () {
  try { localStorage.setItem(CHAVE, JSON.stringify(B12.DB)); }
  catch (e) {
    /* aparelho cheio: o que mais pesa é o cofre local (12 cópias inteiras).
       Fica só a mais nova — o cofre de verdade agora mora na nuvem — e tenta
       de novo. Sem isso a mudança morria no próximo fechar do app. */
    try {
      var cc = cofreLer(); cc.copias = cc.copias.slice(0, 1);
      localStorage.setItem(COFRE, JSON.stringify(cc));
      localStorage.setItem(CHAVE, JSON.stringify(B12.DB));
    } catch (e2) { console.warn('não coube no aparelho', e2); }
  }
  B12.cofreGuardar('auto');
  /* o aparelho continua guardando (é o que faz abrir rápido e sem internet),
     mas agora a mudança também sobe. Ver sincronia.js. */
  if (B12.sincAgendar) B12.sincAgendar();
};

/* --------------------------------------------------------------------- cofre */
function cofreLer(){ try{ return JSON.parse(localStorage.getItem(COFRE)) || {copias:[]}; }
                     catch(e){ return {copias:[]}; } }
function cofrePeso(d){ return (d.reservas||[]).length + (d.lancamentos||[]).length +
                              (d.contas||[]).length + (d.saidas||[]).length +
                              (d.clientes||[]).length + (d.patio||[]).length +
                              (d.manutencoes||[]).length; }
var cofreUltimo = 0;
B12.cofreGuardar = function (motivo) {
  var agora = Date.now();
  if (motivo === 'auto' && agora - cofreUltimo < 120000) return false;   /* no máximo a cada 2 min */
  cofreUltimo = agora;
  var d = B12.DB, peso = cofrePeso(d), c = cofreLer(), dia = B12.hoje();
  var maiorTudo = Math.max.apply(null, [0].concat(c.copias.map(function(x){return x.peso||0})));
  var maiorHoje = Math.max.apply(null, [0].concat(
    c.copias.filter(function(x){return x.dia===dia}).map(function(x){return x.peso||0})));
  /* as duas travas: vazio não come cheio, e perda de metade é suspeita */
  if (peso === 0 && maiorTudo > 0) return false;
  if (peso > 0 && maiorHoje > 0 && peso < maiorHoje*0.5 && motivo !== 'mao') return false;
  c.copias.unshift({ em:new Date().toISOString(), dia:dia, peso:peso, motivo:motivo,
                     dados:JSON.parse(JSON.stringify(d)) });
  c.copias = c.copias.slice(0, 12);
  try { localStorage.setItem(COFRE, JSON.stringify(c)); return true; }
  catch (e) { c.copias = c.copias.slice(0,4);
              try{ localStorage.setItem(COFRE, JSON.stringify(c)); }catch(e2){} return false; }
};
B12.cofreCopias = function(){ return cofreLer().copias.map(function(x){
  return { em:x.em, dia:x.dia, peso:x.peso, motivo:x.motivo }; }); };

/* ==================================================== semente de demonstração */
B12.semear = function () {
  var D = B12.DB, hoje = B12.hoje(), ym = B12.mesAtual();
  var ano = +ym.slice(0,4), mes = +ym.slice(5,7);
  var diaHoje = +hoje.slice(8,10);

  /* mês anterior inteiro + mês corrente até hoje, para haver comparação */
  var ymAnt = B12.mesMais(ym, -1);
  [[ymAnt, 99], [ym, diaHoje]].forEach(function (par) {
    var y = +par[0].slice(0,4), mm = +par[0].slice(5,7), ate = par[1];
    B12.gerarMes(y, mm).forEach(function (m) {
      if (m.dia > ate) return;
      var data = par[0] + '-' + String(m.dia).padStart(2,'0');
      if (m.travessia) D.lancamentos.push(lanc(data,'entrada','Travessias','Lancha',
        m.travessias+' travessias · '+m.pax+' passageiros', m.travessia, pgSorteado(m.dia)));
      if (m.estacionamento) D.lancamentos.push(lanc(data,'entrada','Estacionamento','Estacionamento',
        'Diárias do dia', m.estacionamento, pgSorteado(m.dia+1)));
      if (m.passeio) D.lancamentos.push(lanc(data,'entrada','Passeios','Lancha',
        m.passeios+' passeios vendidos', m.passeio, pgSorteado(m.dia+2)));
      if (m.combustivel) D.lancamentos.push(lanc(data,'saida','Combustível','Lancha',
        'Abastecimento', m.combustivel, 'dinheiro'));
      /* uma comissão de pousada de vez em quando */
      if (m.dia % 9 === 0) D.lancamentos.push(lanc(data,'entrada','Comissões de hospedagem',
        'Receptivo B12','Comissão de hospedagem', Math.round(m.travessia*0.06)+180, 'pix'));
    });
    /* as fixas do mês anterior entram já pagas */
    if (par[1] === 99) B12.CONTAS_FIXAS.forEach(function (c) {
      D.lancamentos.push(lanc(par[0]+'-'+String(c.dia).padStart(2,'0'),'saida',c.cat,c.centro,c.desc,c.valor,'pix'));
    });
  });

  /* despesas fixas do mês, com as que já venceram marcadas como pagas */
  B12.CONTAS_FIXAS.forEach(function (c, i) {
    var venc = ym + '-' + String(c.dia).padStart(2,'0');
    var paga = c.dia <= diaHoje;
    D.contas.push({ id:'c'+i, tipo:'pagar', desc:c.desc, valor:c.valor, venc:venc,
      cat:c.cat, centro:c.centro, fixa:true, paga:paga, avisar:true, demo:true });
    if (paga) D.lancamentos.push(lanc(venc,'saida',c.cat,c.centro,c.desc,c.valor,'pix'));
    /* e a do mês que vem, ainda em aberto */
    D.contas.push({ id:'c'+i+'b', tipo:'pagar', desc:c.desc, valor:c.valor,
      venc:B12.mesMais(ym,1)+'-'+String(c.dia).padStart(2,'0'),
      cat:c.cat, centro:c.centro, fixa:true, paga:false, avisar:true, demo:true });
  });

  /* manutenção pontual e uma conta a receber de parceiro */
  D.lancamentos.push(lanc(B12.diaMais(hoje,-6),'saida','Manutenção','Lancha',
    'Troca de óleo e filtros', 1180, 'credito'));
  D.contas.push({ id:'r1', tipo:'receber', desc:'Comissão de hospedagem · Grajagan',
    valor:1840, venc:B12.diaMais(hoje,9), cat:'Comissões de hospedagem',
    centro:'Receptivo B12', paga:false, avisar:true, demo:true });
  D.contas.push({ id:'r2', tipo:'receber', desc:'Pacote fechado · casamento na Ilha',
    valor:4200, venc:B12.diaMais(hoje,22), cat:'Outras receitas',
    centro:'Lancha', paga:false, avisar:true, demo:true });

  /* saídas programadas para hoje e amanhã (o que a equipe opera) */
  ['08:30','10:00','11:30','13:00','15:00','17:00','19:00'].forEach(function (h,i) {
    D.saidas.push({ id:'s'+i, data:hoje, hora:h, embarcacao:'l01', destino: i%2?'Encantadas':'Brasília',
      sentido:'ida', vagas:B12.CAPACIDADE, ocupadas: Math.max(0, 11-i*2 + (i%3)), marinheiro:'Ismael', demo:true });
  });
  ['09:30','12:00','16:00','18:00','20:30'].forEach(function (h,i) {
    D.saidas.push({ id:'v'+i, data:hoje, hora:h, embarcacao:'l01', destino:'Pontal do Sul',
      sentido:'volta', vagas:B12.CAPACIDADE, ocupadas: Math.max(0, 9-i*2), marinheiro:'Ismael', demo:true });
  });

  semearOperacao(D, hoje);
  semearTurista(D, hoje);

  D.semeado = true;
  D.demoDia = hoje;
  /* 24/11/2026: a demonstração também criava horário repetido no mesmo dia —
     eu vi 09:30 duas vezes e 18:00 duas vezes na tela. Horário repetido não
     pode existir em lugar nenhum: ele divide os passageiros entre duas
     lanchas que são a mesma. */
  try { B12.limparSaidasRepetidas(); } catch (e) {}
  try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) {}
};

/* ---- três reservas como se fossem deste celular, em três momentos ---- */
function semearTurista(D, hoje) {
  function faixaTxt(f) { var t = B12.DB.ajustes.tabela[f]; return t.de + ' às ' + t.ate; }
  function tot(pax, cri, faixa, dd) {
    var p = B12.preco({ produto: 'regular', pax: pax, criancas: cri, faixa: faixa, diarias: dd, pg: 'pix' });
    return p ? p.total : 0;
  }
  /* 1. voltando hoje, sem horário marcado: aparecem os botões de volta */
  var ontem = B12.diaMais(hoje, -1);
  D.reservas.unshift({ id: 'rs-app-demo-1', cod: 'B12-3172', origem: 'app', demo: true,
    nome: 'Carlos Menezes', zap: '41991234567', email: 'carlos.menezes@exemplo.com', instagram: '',
    pax: 2, criancas: 0, ida: ontem, volta: hoje, destino: 'Brasília', pousada: 'Grajagan Surf Resort',
    produto: 'Travessia regular', faixa: faixaTxt('dia'), estacionamento: 0, placa: '', pg: 'Pix',
    total: tot(2, 0, 'dia', 0), situacao: 'confirmada', saidaId: null, saidaVoltaId: null,
    aceitaOfertas: true, aceites: { termos: ontem + 'T09:12:00.000Z', ofertas: ontem + 'T09:12:00.000Z', versao: 'termos-v1' },
    criada: ontem + 'T09:12:00.000Z', confirmadaEm: ontem + 'T09:40:00.000Z' });

  /* 2. chegando hoje com carro, volta marcada daqui a dois dias */
  var depois = B12.diaMais(hoje, 2);
  var ida10 = D.saidas.filter(function (x) { return x.data === hoje && x.sentido === 'ida' && x.hora === '10:00'; })[0];
  B12.abrirIdas(depois, B12.idasSugeridas());
  B12.abrirVoltas(depois, B12.voltasSugeridas());
  var volta16 = D.saidas.filter(function (x) { return x.data === depois && x.sentido === 'volta' && x.hora === '16:00'; })[0];
  D.reservas.unshift({ id: 'rs-app-demo-2', cod: 'B12-5809', origem: 'app', demo: true,
    nome: 'Fernanda Klein', zap: '41998765432', email: 'fe.klein@exemplo.com', instagram: 'fe.klein',
    pax: 3, criancas: 1, ida: hoje, volta: depois, destino: 'Encantadas', pousada: 'Pousada das Gêmeas',
    produto: 'Travessia regular', faixa: faixaTxt('dia'), estacionamento: 2, placa: 'FKL2D34', pg: 'Cartão de crédito',
    total: tot(3, 1, 'dia', 2), situacao: 'confirmada', saidaId: ida10 ? ida10.id : null,
    saidaVoltaId: volta16 ? volta16.id : null,
    aceitaOfertas: true, aceites: { termos: ontem + 'T20:05:00.000Z', ofertas: ontem + 'T20:05:00.000Z', versao: 'termos-v1' },
    criada: ontem + 'T20:05:00.000Z', confirmadaEm: ontem + 'T20:30:00.000Z' });
  if (ida10) ida10.ocupadas = Math.min(ida10.vagas, (ida10.ocupadas || 0) + 3);
  if (volta16) volta16.ocupadas = (volta16.ocupadas || 0) + 3;

  /* 3. pedido de amanhã, ainda esperando a B12 confirmar */
  var amanha = B12.diaMais(hoje, 1);
  D.reservas.unshift({ id: 'rs-app-demo-3', cod: 'B12-7420', origem: 'app', demo: true,
    nome: 'Pedro Alencar', zap: '41997700123', email: '', instagram: 'pedroalencar.foto',
    pax: 4, criancas: 1, ida: amanha, volta: B12.diaMais(hoje, 3), destino: 'Brasília', pousada: 'Ainda não escolhi',
    produto: 'Travessia regular', faixa: faixaTxt('tarde'), estacionamento: 0, placa: '', pg: 'Pix',
    total: tot(4, 1, 'tarde', 0), situacao: 'pedida', saidaId: null, saidaVoltaId: null,
    aceitaOfertas: false, aceites: { termos: hoje + 'T08:41:00.000Z', ofertas: null, versao: 'termos-v1' },
    criada: hoje + 'T08:41:00.000Z' });

  /* as três viram ficha, como qualquer reserva */
  D.reservas.filter(function (r) { return /^rs-app-demo-/.test(r.id); }).forEach(function (r) {
    var fc = B12.salvarCliente({ nome: r.nome, whats: r.zap, email: r.email, instagram: r.instagram,
      pousada: r.pousada !== 'Ainda não escolhi' ? r.pousada : '', aceitaOfertas: r.aceitaOfertas, origem: 'app' });
    if (fc.ok) { r.clienteId = fc.cliente.id; fc.cliente.demo = true; }
  });
}

/* ---- a demonstração se renova a cada dia: some o que é demo, fica o que é de verdade ---- */
B12.refrescarDemo = function (forcar) {
  var D = B12.DB, hoje = B12.hoje();
  if (!forcar && D.demoDia === hoje) return false;
  var ehDemo = B12.ehDemo;
  ['reservas','lancamentos','contas','saidas','patio','manutencoes','clientes'].forEach(function (k) {
    D[k] = (D[k] || []).filter(function (x) { return !ehDemo(x); });
  });
  /* saídas criadas pela grade em dias que já passaram também saem, para não acumular */
  D.saidas = D.saidas.filter(function (x) { return !(x.grade && x.data < hoje && !B12.DB.reservas.some(function (r) { return r.saidaId === x.id || r.saidaVoltaId === x.id; })); });
  D.semeado = false;
  B12.semear();
  return true;
};

/* ---- clientes, passageiros do dia, pátio e manutenção (demonstração) ---- */
function semearOperacao(D, hoje) {
  var NOMES = ['Ana Paula Ribeiro','Marcelo Tavares','Juliana Nunes','Rafael Prado',
    'Camila Bittencourt','Eduardo Salles','Patrícia Lemos','Thiago Moreira',
    'Fernanda Klein','Bruno Carvalho','Larissa Fontes','Gustavo Andrade',
    'Vanessa Duarte','Rodrigo Peixoto'];
  var POUS = B12.PARCEIROS.map(function (p) { return p.nome; });
  var CIDADES = ['Curitiba','São Paulo','Joinville','Londrina','Ponta Grossa',
    'Maringá','Florianópolis','Cascavel'];
  var sem = 7;
  function r(n) { sem = (sem * 9301 + 49297) % 233280; return Math.floor(sem / 233280 * n); }

  NOMES.forEach(function (nome, i) {
    var pn = nome.toLowerCase().split(' ')[0];
    D.clientes.push({
      id: 'cl-demo-' + i, nome: nome,
      whats: '41' + (90000000 + r(9999999)),
      email: pn + '@exemplo.com.br',
      instagram: i % 3 === 0 ? pn + '.viagens' : '',
      pousada: i % 4 === 0 ? '' : POUS[r(POUS.length)],
      cidade: CIDADES[r(CIDADES.length)],
      obs: '', aceitaOfertas: i % 3 !== 1,
      consentidoEm: i % 3 !== 1 ? new Date().toISOString() : null,
      criadoEm: new Date().toISOString(),
      viagens: 1 + r(4), gasto: 180 + r(9) * 120
    });
  });

  /* passageiros distribuídos nas saídas de hoje */
  var idas = D.saidas.filter(function (s) { return s.data === hoje && s.sentido === 'ida'; });
  /* na demonstração as buscas de hoje já estão abertas, como estariam se o
     Dhalsin tivesse montado ontem */
  if (!D.saidas.some(function (s) { return s.data === hoje && s.sentido === 'volta'; })) {
    B12.abrirVoltas(hoje, B12.voltasSugeridas());
  }
  var voltas = D.saidas.filter(function (s) { return s.data === hoje && s.sentido === 'volta'; });
  idas.forEach(function (s, i) {
    var quantos = 1 + r(3);
    s.ocupadas = 0;
    for (var k = 0; k < quantos; k++) {
      var c = D.clientes[(i * 3 + k) % D.clientes.length];
      var pax = 1 + r(3);
      if (s.ocupadas + pax > s.vagas) break;
      s.ocupadas += pax;
      D.reservas.push({
        id: 'rs-demo-' + i + '-' + k, cod: 'B12-' + (2000 + i * 40 + k * 7), origem: 'demo',
        nome: c.nome, zap: c.whats, email: c.email, pax: pax, criancas: 0,
        ida: hoje, volta: k % 2 ? B12.diaMais(hoje, 2) : hoje,
        destino: s.destino, pousada: c.pousada,
        produto: 'Travessia regular', faixa: '08h30 às 18h00',
        estacionamento: 0, pg: 'Pix', total: pax * 120,
        situacao: 'confirmada', saidaId: s.id,
        saidaVoltaId: (k % 2 === 0 && i % 2 === 0) ? (voltas[i % voltas.length] || {}).id : null,
        criada: new Date().toISOString()
      });
    }
  });
  voltas.forEach(function (s) {
    s.ocupadas = D.reservas.filter(function (x) { return x.saidaVoltaId === s.id; })
      .reduce(function (t, x) { return t + x.pax; }, 0);
  });

  /* carros no pátio */
  [['ABC1D23','Gol','prata',3,'A02'],['QRS4E56','Onix','branco',1,'A05'],
   ['MNO7F89','HB20','preto',5,'B01'],['XYZ2G34','Compass','cinza',2,'']]
  .forEach(function (v, i) {
    var c = D.clientes[i * 3];
    D.patio.push({
      id: 'pt-demo-' + i, placa: v[0], modelo: v[1], cor: v[2],
      clienteId: c.id, nome: c.nome, whats: c.whats,
      entrada: B12.diaMais(hoje, -v[3]),
      saidaPrevista: B12.diaMais(hoje, i === 2 ? -1 : 1 + i),
      vaga: v[4], diaria: B12.DB.ajustes.diaria, saidaReal: null, pago: false, valorPago: 0,
      criadoEm: new Date().toISOString()
    });
  });

  /* manutenções recentes */
  [['Troca de óleo e filtros','óleo, 2 filtros','preventiva',480,-22],
   ['Revisão da rabeta','retentores, o-rings','corretiva',1180,-9],
   ['GPS náutico novo','GPS 7 polegadas','investimento',2560,-40]]
  .forEach(function (m, i) {
    D.manutencoes.push({
      id: 'mn-demo-' + i, data: B12.diaMais(hoje, m[4]), embarcacao: 'l01',
      tipo: m[2], descricao: m[0], pecas: m[1], fornecedor: 'Marina Michel',
      valor: m[3], horasMotor: 1200 + i * 40, proxima: '',
      criadoEm: new Date().toISOString()
    });
    D.lancamentos.push(lanc(B12.diaMais(hoje, m[4]), 'saida',
      m[2] === 'investimento' ? 'Compras e fornecedores' : 'Manutenção', 'Lancha',
      m[0], m[3], 'pix'));
    if (m[2] === 'investimento') D.lancamentos[0].investimento = true;
  });
}
function lanc(data,tipo,cat,centro,desc,valor,pg){
  return { id:'l'+Math.random().toString(36).slice(2,9), data:data, tipo:tipo, cat:cat,
           centro:centro, desc:desc, valor:Math.round(valor), pg:pg||'pix', origem:'demo' };
}
function pgSorteado(n){ var f=['credito','credito','debito','pix','credito','dinheiro','pix']; return f[n%7]; }

/* ============================================================ motor de preço */
function horaNum(s) { var m = String(s || '').match(/(\d{1,2})[h:](\d{2})/); return m ? +m[1] + (+m[2]) / 60 : null; }
B12.faixaHora = function (hhmm) {
  if (!hhmm) return 'dia';
  var h = horaNum(hhmm), T = B12.DB.ajustes.tabela;
  if (h == null) return 'dia';
  /* as faixas vêm da tabela do dono; a última que começa antes da hora vence */
  var f = 'fora';
  ['dia','tarde','noite'].forEach(function (k) {
    var de = horaNum(T[k].de), ate = horaNum(T[k].ate);
    if (de != null && h >= de && (ate == null || h < ate || k === 'noite' && h < ate)) f = k;
  });
  return f;
};
B12.faixaTxt = function (f) { var t = B12.DB.ajustes.tabela[f]; return t ? t.de + ' às ' + t.ate : 'outro horário'; };
/* Devolve {trecho, total, detalhe} ou null quando é sob consulta. */
B12.preco = function (o) {
  var faixa = o.faixa || 'dia';
  if (faixa === 'fora') return null;
  var t = B12.DB.ajustes.tabela[faixa];
  /* Pagantes é o que manda no preço do náutico, não quanta gente veio no carro.
     Se o balcão digitou direto, vale o que ele digitou; senão desconta as crianças. */
  var pagantes = (o.pagantes != null && o.pagantes !== '')
    ? Math.max(0, Number(o.pagantes) || 0)
    : Math.max(0, (o.pax||0) - (o.criancas||0));
  var trecho;
  if (o.produto === 'nautico') {
    /* de 1 a 3 pagantes é valor fixo; do 4º pagante em diante é por pessoa, com o
       fixo servindo de mínimo — senão um grupo de 4 com 2 crianças pagaria menos
       que um casal */
    trecho = (pagantes <= 3) ? t.fixo : Math.max(t.fixo, t.pessoa * pagantes);
  } else {
    trecho = B12.DB.ajustes.regular * pagantes;
  }
  var trechos = o.soIda ? 1 : 2;
  var travessia = trecho * trechos;
  var estac = o.diarias ? B12.DB.ajustes.diaria * o.diarias : 0;
  var sub = travessia + estac;
  var desc = (o.pg === 'dinheiro') ? Math.round(sub * (B12.DB.ajustes.descDinheiro || 0)) : 0;
  return { trecho:trecho, trechos:trechos, travessia:travessia, estacionamento:estac,
           desconto:desc, total:sub - desc, pagantes:pagantes, faixaTxt:t.de+' às '+t.ate };
};
/* ---------------------------------------------- as diárias do balcão
   12/11/2026. O balcão mandava `diarias: 0` para B12.preco, então o
   estacionamento NUNCA entrava no valor sugerido: a pessoa deixava o carro
   três dias e a tela somava só a travessia.

   Conta pela MESMA regra do pátio (B12.diariasDe), e não por uma subtração de
   datas própria: se o Dhalsin põe o pátio em "24 horas" com tolerância, o
   balcão tem de dizer o mesmo número que a tela do pátio vai cobrar na saída.
   Dois lugares com contas diferentes para o mesmo carro é briga no balcão. */
B12.diariasBalcao = function (ida, hora, volta, horaVolta) {
  if (!ida || !volta || volta < ida) return 0;
  var falso = { entrada: ida, entradaEm: B12.instante(ida, hora || '12:00'),
                diaria: B12.DB.ajustes.diaria };
  return B12.diariasDe(falso, B12.instante(volta, horaVolta || hora || '12:00'));
};

/* O nome de uma forma de pagamento para a TELA. As telas de relatório
   escreviam a chave crua — "credito", "debito", "transferencia" — e com a
   opção nova apareceria "adefinir". Chave é para o banco; gente lê nome. */
B12.pgNome = function (k) {
  return ({ pix:'Pix', dinheiro:'Dinheiro', credito:'Cartão de crédito',
            debito:'Cartão de débito', transferencia:'Transferência',
            adefinir:'A definir' })[k] || k || '—';
};

/* ============================================ COMO A B12 CONTA DIÁRIA
   24/11/2026, dele, e é dinheiro:

     "multiplicar pelos dias e não diárias, seria referente ao dia da chegada
      e partida... por exemplo chegou dia 25 e voltou dia 27 — então são 3
      diárias."

   O app contava a DIFERENÇA entre as datas: 27 − 25 = 2. Mas o carro ocupou
   a vaga no dia 25, no 26 e no 27. São três dias de pátio, e a B12 cobra os
   três — como todo estacionamento de praia cobra.

   A conta certa é a diferença MAIS UM: o dia da chegada e o da partida
   contam os dois. Entrou e saiu no mesmo dia continua sendo 1.

   O erro custava uma diária em CADA carro. Com 10 carros por dia a R$ 50,
   eram R$ 500 por dia saindo de graça do pátio. */
B12.diarias = function (ida, volta) {
  if (!ida || !volta) return 1;
  var d = (new Date(volta+'T12:00') - new Date(ida+'T12:00')) / 86400000;
  return d > 0 ? Math.round(d) + 1 : 1;
};

/* ======================================================== motor do financeiro */
function noMes(l, ym){ return l.data.slice(0,7) === ym; }

B12.resumoMes = function (ym) {
  var L = B12.DB.lancamentos.filter(function(l){ return noMes(l, ym); });
  var r = { entradas:0, saidas:0, porCat:{}, porCentro:{}, porPg:{}, taxa:0 };
  L.forEach(function (l) {
    if (l.tipo === 'entrada') {
      r.entradas += l.valor;
      r.porPg[l.pg] = (r.porPg[l.pg]||0) + l.valor;
      r.taxa += l.valor * (B12.DB.ajustes.taxas[l.pg] || 0);
    } else {
      r.saidas += l.valor;
      r.porCentro[l.centro] = (r.porCentro[l.centro]||0) + l.valor;
    }
    r.porCat[l.cat] = (r.porCat[l.cat]||0) + l.valor;
  });
  r.taxa = Math.round(r.taxa);
  r.lucro = r.entradas - r.saidas - r.taxa;
  r.margem = r.entradas ? r.lucro / r.entradas : 0;
  return r;
};

/* mesmo período: só até o dia N do mês, para comparar laranja com laranja */
B12.resumoMesAte = function (ym, diaLimite) {
  var lim = ym + '-' + String(diaLimite).padStart(2,'0');
  var L = B12.DB.lancamentos.filter(function (l) {
    return l.data.slice(0,7) === ym && l.data <= lim; });
  var e = 0, s = 0;
  L.forEach(function (l) { if (l.tipo === 'entrada') e += l.valor; else s += l.valor; });
  return { entradas:e, saidas:s, lucro:e-s };
};

B12.resumoDia = function (iso) {
  var L = B12.DB.lancamentos.filter(function(l){ return l.data === iso; });
  var r = { faturamento:0, combustivel:0, saidas:0, travessias:0, pax:0, passeios:0 };
  L.forEach(function (l) {
    if (l.tipo === 'entrada') {
      r.faturamento += l.valor;
      var m = /(\d+) travessias · (\d+) passageiros/.exec(l.desc||'');
      if (m) { r.travessias += +m[1]; r.pax += +m[2]; }
      var p = /(\d+) passeios/.exec(l.desc||''); if (p) r.passeios += +p[1];
    } else {
      r.saidas += l.valor;
      if (l.cat === 'Combustível') r.combustivel += l.valor;
    }
  });
  r.resultado = r.faturamento - r.saidas;
  return r;
};

B12.periodo = function (de, ate) {
  var L = B12.DB.lancamentos.filter(function(l){ return l.data >= de && l.data <= ate; });
  var e=0,s=0; L.forEach(function(l){ if(l.tipo==='entrada') e+=l.valor; else s+=l.valor; });
  return { entradas:e, saidas:s, lucro:e-s };
};

/* saldo de caixa hoje = saldo inicial + tudo que já entrou − tudo que já saiu */
B12.saldo = function () {
  var s = B12.DB.ajustes.saldoInicial;
  B12.DB.lancamentos.forEach(function(l){ s += (l.tipo==='entrada' ? l.valor : -l.valor); });
  return Math.round(s);
};

/* projeção: saldo daqui a N dias, somando contas com data */
B12.projecao = function (dias) {
  var lim = B12.diaMais(B12.hoje(), dias), hoje = B12.hoje();
  var s = B12.saldo(), aPagar = 0, aReceber = 0;
  B12.DB.contas.forEach(function (c) {
    if (c.paga || c.venc <= hoje || c.venc > lim) return;
    if (c.tipo === 'pagar') aPagar += c.valor; else aReceber += c.valor;
  });
  /* receita esperada no período, pela sazonalidade real */
  var prev = B12.receitaPrevista(hoje, lim);
  return { saldoHoje:s, aPagar:aPagar, aReceber:aReceber, previsto:prev,
           fim: Math.round(s - aPagar + aReceber + prev) };
};

/* quanto a empresa deve faturar entre duas datas, pela sazonalidade real */
B12.receitaPrevista = function (de, ate) {
  var total = 0, d = de;
  var guarda = 0;
  while (d < ate && guarda++ < 400) {
    d = B12.diaMais(d, 1);
    var mes = +d.slice(5,7), dw = new Date(d+'T12:00').getDay();
    var peso = [1.00,.62,.66,.38,.30,.20,.28,.42,.33,.40,.40,.85][mes-1];
    var dias = new Date(+d.slice(0,4), mes, 0).getDate();
    var fds = (dw===5||dw===6||dw===0) ? 1.85 : 0.62;
    total += (82000*peso/dias) * fds * 0.92;      /* 0,92: só o que é receita líquida de caixa */
  }
  return Math.round(total);
};

/* ---------------------------------------------- "Quanto posso retirar?" (D14) */
B12.retirada = function (pedido) {
  var p60 = B12.projecao(60), min = B12.DB.ajustes.reservaMinima;
  var disponivel = p60.fim - min;
  var seguro = Math.max(0, Math.floor(disponivel/500)*500);
  return {
    pedido: pedido,
    saldoHoje: p60.saldoHoje,
    aPagar: p60.aPagar,
    aReceber: p60.aReceber,
    previsto: p60.previsto,
    em60: p60.fim,
    reservaMinima: min,
    seguro: seguro,
    ok: pedido <= seguro,
    faltaria: Math.max(0, pedido - seguro)
  };
};

/* ------------------------------------------------------------ histórico real */
B12.histPorAno = function () {
  var a = {};
  B12.HIST_VENDAS.forEach(function (m) {
    var y = +m[0].slice(0,4);
    a[y] = a[y] || { meses:0, lanc:0, pax:0, trav:0, est:0, comb:0, desp:0 };
    a[y].meses++; a[y].lanc+=m[1]; a[y].pax+=m[2]; a[y].trav+=m[3]; a[y].est+=m[4];
  });
  B12.HIST_COMBUSTIVEL.forEach(function (m) { var y=+m[0].slice(0,4); if(a[y]) a[y].comb+=m[1]; });
  B12.HIST_DESPESAS.forEach(function (m) { var y=+m[0].slice(0,4); if(a[y]) a[y].desp+=m[1]; });
  var out = [];
  for (var y=2015; y<=2025; y++) {
    var o = a[y] || { meses:0,lanc:0,pax:0,trav:0,est:0,comb:0,desp:0 };
    o.ano = y; o.receita = o.trav + o.est;
    o.media = o.meses ? Math.round(o.receita/o.meses) : 0;
    o.porPax = o.pax ? Math.round(o.trav/o.pax) : 0;
    o.custo = o.comb + o.desp;
    out.push(o);
  }
  return out;
};
B12.histMes = function (ym) {
  var m = B12.HIST_VENDAS.filter(function(x){ return x[0]===ym; })[0];
  return m ? { lanc:m[1], pax:m[2], trav:m[3], est:m[4], receita:m[3]+m[4] } : null;
};
/* mesmo mês, todos os anos com registro (pedido H1) */
B12.mesmoMes = function (mes) {
  var out = [];
  B12.HIST_VENDAS.forEach(function (m) {
    if (+m[0].slice(5,7) === mes) out.push({ ano:+m[0].slice(0,4), receita:m[3]+m[4], pax:m[2] });
  });
  return out.sort(function(a,b){ return a.ano-b.ano; });
};

/* --------------------------------------------------- "Como está a empresa?" */
B12.diagnostico = function () {
  var ym = B12.mesAtual(), r = B12.resumoMes(ym);
  var diaHoje = +B12.hoje().slice(8);
  var ant = B12.resumoMesAte(B12.mesMais(ym,-1), diaHoje);
  var f = [];
  if (ant.entradas > 0) {
    var d = (r.entradas - ant.entradas) / ant.entradas;
    f.push('Até o dia ' + diaHoje + ', seu faturamento está ' + B12.pct(d) +
           ' em relação ao mesmo ponto do mês passado.');
  }
  var trav = r.porCat['Travessias']||0;
  if (r.entradas) f.push('As travessias são ' + Math.round(trav/r.entradas*100) + '% da receita do mês.');
  if (r.taxa) f.push('A maquininha levou ' + B12.brl(r.taxa) + ' este mês, ' +
                     (r.entradas? (r.taxa/r.entradas*100).toFixed(1).replace('.',',') : 0) + '% do que entrou.');
  var comb = r.porCat['Combustível']||0;
  if (comb && r.entradas) f.push('O combustível ficou em ' + Math.round(comb/r.entradas*100) + '% da receita.');
  var mes = +ym.slice(5,7), mm = B12.mesmoMes(mes);
  if (mm.length > 1) {
    var melhor = mm.reduce(function(a,b){ return b.receita>a.receita?b:a; });
    f.push('No histórico, o melhor ' + B12.MESNOME[mes-1] + ' foi o de ' + melhor.ano +
           ', com ' + B12.brl(melhor.receita) + '.');
  }
  var ret = B12.retirada(0);
  f.push(ret.seguro > 0
    ? 'Hoje dá para retirar com segurança até ' + B12.brl(ret.seguro) + ' sem furar a reserva.'
    : 'Neste momento não há folga sobre a reserva mínima. Não é hora de retirar.');
  var prox = B12.contasProximas(7);
  if (prox.length) f.push('Nos próximos 7 dias vencem ' + prox.length + ' contas, somando ' +
    B12.brl(prox.reduce(function(s,c){return s+c.valor;},0)) + '.');
  return f;
};

B12.contasProximas = function (dias) {
  var hoje = B12.hoje(), lim = B12.diaMais(hoje, dias);
  return B12.DB.contas.filter(function (c) {
    return !c.paga && c.tipo==='pagar' && c.venc >= hoje && c.venc <= lim;
  }).sort(function(a,b){ return a.venc < b.venc ? -1 : 1; });
};
B12.contasVencidas = function () {
  var hoje = B12.hoje();
  return B12.DB.contas.filter(function(c){ return !c.paga && c.tipo==='pagar' && c.venc < hoje; });
};

/* ------------------------------------------------------------------ reservas */
/* O código da reserva identifica a VIAGEM. Nunca se repete dentro deste banco:
   sorteia 4 dígitos e confere contra todas as reservas já existentes. Se um dia
   os 9.000 códigos acabarem, passa a 5 dígitos. Na nuvem, quem gera é o servidor. */
B12.gerarCodigo = function () {
  var usados = {};
  B12.DB.reservas.forEach(function (x) { usados[x.cod] = 1; });
  var c, tentativas = 0;
  do { c = 'B12-' + Math.floor(1000 + Math.random() * 9000); }
  while (usados[c] && ++tentativas < 200);
  if (usados[c]) { do { c = 'B12-' + Math.floor(10000 + Math.random() * 90000); } while (usados[c]); }
  return c;
};
B12.novaReserva = function (r) {
  r.id = novoId('rs');
  r.cod = B12.gerarCodigo();
  r.criada = new Date().toISOString();
  r.situacao = 'pedida';        /* pedida -> confirmada -> concluída (ou cancelada) */
  r.origem = 'app';             /* feita pelo turista neste aparelho */
  r.saidaId = null;             /* a B12 coloca numa saída de ida ao confirmar */
  r.saidaVoltaId = null;        /* o turista escolhe no dia da volta */
  r.placa = String(r.placa || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  /* toda reserva vira (ou atualiza) uma ficha de cliente no painel */
  if (!r.clienteId) {
    var fc = B12.salvarCliente({ nome: r.nome, whats: r.zap, email: r.email, instagram: r.instagram,
      pousada: (r.pousada && r.pousada !== 'Ainda não escolhi') ? r.pousada : '',
      aceitaOfertas: !!r.aceitaOfertas, origem: 'app' });
    if (fc.ok) r.clienteId = fc.cliente.id;
  }
  B12.DB.reservas.unshift(r);
  B12.salvar();
  return r;
};

/* ---- o caminho entre o cliente e a B12 ---- */
B12.minhasReservas = function () {
  return B12.DB.reservas.filter(function (r) { return r.origem === 'app' || r.recuperada; });
};
B12.reservaPorId = function (id) {
  return B12.DB.reservas.filter(function (r) { return r.id === id || r.cod === id; })[0] || null;
};
/* pedidos que chegaram e a B12 ainda não colocou em nenhuma saída */
B12.pedidosNovos = function () {
  return B12.DB.reservas.filter(function (r) {
    return !r.saidaId && r.situacao === 'pedida';
  }).sort(function (a, b) { return a.ida < b.ida ? -1 : 1; });
};
B12.confirmarReserva = function (reservaId, saidaId) {
  var r = B12.reservaPorId(reservaId);
  var s = B12.DB.saidas.filter(function (x) { return x.id === saidaId; })[0];
  if (!r || !s) return { erro: 'Reserva ou saída não encontrada.' };
  var ocup = B12.DB.reservas.filter(function (x) { return x.saidaId === saidaId; })
    .reduce(function (t, x) { return t + (x.pax || 1); }, 0);
  if (ocup + (r.pax || 1) > s.vagas) return { erro: 'A saída das ' + s.hora + ' está lotada.' };
  r.saidaId = saidaId; r.situacao = 'confirmada'; r.confirmadaEm = new Date().toISOString();
  s.ocupadas = ocup + (r.pax || 1);
  /* a venda entra no financeiro sozinha, sem digitar de novo */
  /* PAGA NA SAÍDA: confirmar a reserva NÃO é venda. O dinheiro só entra no
     caixa quando a pessoa paga, no fim, pelo botão Receber. Antes disso a
     reserva fica como conta aberta, com o valor previsto. */
  r.aReceber = r.total || 0;
  r.pago = false;

  B12.salvar();
  return { ok: true, reserva: r, saida: s };
};
B12.marcarVolta = function (reservaId, saidaVoltaId) {
  var r = B12.reservaPorId(reservaId);
  var s = B12.DB.saidas.filter(function (x) { return x.id === saidaVoltaId; })[0];
  if (!r || !s) return { erro: 'Horário não encontrado.' };
  var ocup = B12.DB.reservas.filter(function (x) { return x.saidaVoltaId === saidaVoltaId && x.id !== r.id; })
    .reduce(function (t, x) { return t + (x.pax || 1); }, 0);
  if (ocup + (r.pax || 1) > s.vagas) return { erro: 'O retorno das ' + s.hora + ' já está lotado.' };
  if (r.saidaVoltaId) {                       /* trocou de horário: libera o anterior */
    var ant = B12.DB.saidas.filter(function (x) { return x.id === r.saidaVoltaId; })[0];
    if (ant) ant.ocupadas = Math.max(0, ant.ocupadas - (r.pax || 1));
  }
  r.saidaVoltaId = saidaVoltaId; r.voltaMarcadaEm = new Date().toISOString();
  s.ocupadas = ocup + (r.pax || 1);
  B12.salvar();
  return { ok: true, reserva: r, saida: s };
};
/* carros que devem chegar: reservas com placa, chegando hoje ou antes, ainda fora do pátio */
/* ============================================== quem está na Ilha agora
   O Dhalsin precisa saber, a qualquer hora: quem foi, quando volta, e como
   falar com cada um. Isto é segurança, não relatório. */
/* ===================================================== RELATÓRIO POR PERÍODO
   13/10/2026. O Dhalsin pediu relatório por mês, por ano e por período
   escolhido — e com o HISTÓRICO da planilha separado do que o app passou a
   registrar. São duas fontes diferentes e somar as duas seria mentira:
   a planilha tem 12.267 lançamentos de 2015 a 2025, com 45 meses em branco e
   913 linhas sem data válida; o app tem o que foi digitado desde que ele
   começou a usar. Por isso cada uma aparece no seu bloco, com o nome na
   frente. */
B12.relatorio = function (de, ate) {
  var D = B12.DB;
  function dentro(d) { return !!d && d >= de && d <= ate; }
  var r = { de:de, ate:ate, entradas:0, saidas:0, lancamentos:0, porCat:{},
            viagens:0, passageiros:0, reservas:0, demo:0 };

  D.lancamentos.forEach(function (l) {
    if (!dentro(l.data)) return;
    r.lancamentos++;
    if (l.demo) r.demo++;
    if (l.tipo === 'entrada') { r.entradas += l.valor; }
    else { r.saidas += l.valor; }
    var k = (l.tipo === 'entrada' ? '+ ' : '− ') + (l.cat || 'sem categoria');
    r.porCat[k] = (r.porCat[k] || 0) + l.valor;
  });
  D.saidas.forEach(function (sa) { if (dentro(sa.data)) r.viagens++; });
  D.reservas.forEach(function (x) {
    if (x.situacao === 'cancelada' || !dentro(x.ida)) return;
    r.reservas++; r.passageiros += (x.pax || 1);
  });
  r.resultado = r.entradas - r.saidas;
  return r;
};

/* O mesmo recorte, mas na planilha de 2015 a 2025. Cada linha de HIST_VENDAS
   é um MÊS inteiro: [ym, viagens, passageiros, receita, estacionamento]. */
B12.historico = function (de, ate) {
  var h = { de:de, ate:ate, meses:0, viagens:0, passageiros:0, receita:0,
            estacionamento:0, porAno:{} };
  (B12.HIST_VENDAS || []).forEach(function (l) {
    var ym = l[0];
    /* comparar mês com data: '2019-04' cobre de 2019-04-01 a 2019-04-31 */
    if (ym + '-31' < de || ym + '-01' > ate) return;
    h.meses++; h.viagens += l[1]; h.passageiros += l[2];
    h.receita += l[3]; h.estacionamento += l[4];
    var ano = ym.slice(0, 4);
    h.porAno[ano] = h.porAno[ano] || { viagens:0, passageiros:0, receita:0, estacionamento:0, meses:0 };
    h.porAno[ano].meses++; h.porAno[ano].viagens += l[1];
    h.porAno[ano].passageiros += l[2]; h.porAno[ano].receita += l[3];
    h.porAno[ano].estacionamento += l[4];
  });
  h.total = h.receita + h.estacionamento;
  return h;
};

B12.naIlha = function (iso) {
  var hoje = iso || B12.hoje();
  function contato(r, c) {
    return { whats: (r.zap || (c && c.whats) || '').replace(/\D/g, ''),
             email: r.email || (c && c.email) || '',
             instagram: (r.instagram || (c && c.instagram) || '').replace(/^@/, '') };
  }
  var fora = { dia: hoje, agora: [], chegam: [], voltam: [], semVolta: [] };
  B12.DB.reservas.forEach(function (r) {
    if (r.situacao === 'cancelada') return;
    var c = r.clienteId ? B12.DB.clientes.filter(function (x) { return x.id === r.clienteId; })[0] : null;
    var carro = B12.DB.patio.filter(function (p) { return !p.saidaReal && r.placa && p.placa === r.placa; })[0];
    var base = { cod: r.cod, nome: r.nome, pessoas: r.pax, criancas: r.criancas || 0,
      situacao: r.situacao, ida: r.ida, volta: r.volta || '', produto: r.produto,
      pousada: r.pousada && r.pousada !== 'Ainda não escolhi' ? r.pousada : '',
      destino: r.destino, total: r.total, placa: r.placa || '',
      carroNoPatio: !!carro, contato: contato(r, c), clienteId: r.clienteId || '',
      horaVolta: '', diasNaIlha: 0 };
    if (r.saidaVoltaId) {
      var sv = B12.DB.saidas.filter(function (s) { return s.id === r.saidaVoltaId; })[0];
      if (sv) base.horaVolta = sv.hora;
    }
    if (r.ida && r.ida <= hoje && (!r.volta || r.volta >= hoje) && r.situacao === 'confirmada') {
      base.diasNaIlha = Math.max(0, Math.round((new Date(hoje + 'T12:00') - new Date(r.ida + 'T12:00')) / 86400000));
      fora.agora.push(base);
      if (r.volta === hoje) fora.voltam.push(base);
      if (!base.horaVolta && (r.volta === hoje || !r.volta)) fora.semVolta.push(base);
    } else if (r.ida === hoje) {
      fora.chegam.push(base);
    }
  });
  function porHora(a, b) { return (a.horaVolta || 'zz') < (b.horaVolta || 'zz') ? -1 : 1; }
  fora.agora.sort(porHora); fora.voltam.sort(porHora);
  return fora;
};

B12.carrosPrevistos = function (iso) {
  iso = iso || B12.hoje();
  var noPatio = {};
  B12.DB.patio.forEach(function (v) { if (!v.saidaReal) noPatio[v.placa] = 1; });
  return B12.DB.reservas.filter(function (r) {
    return r.placa && r.ida <= iso && r.situacao !== 'cancelada' && !noPatio[r.placa] && !r.patioId;
  });
};
B12.darEntradaDaReserva = function (reservaId) {
  var r = B12.reservaPorId(reservaId);
  if (!r || !r.placa) return { erro: 'Essa reserva não tem placa.' };
  var e = B12.entradaPatio({ placa: r.placa, nome: r.nome, whats: r.zap,
    entrada: B12.hoje(), saidaPrevista: r.volta || '', diaria: B12.DB.ajustes.diaria });
  if (e.erro) return e;
  r.patioId = e.veiculo.id;
  B12.salvar();
  return e;
};
B12.situacaoTxt = function (r) {
  if (r.situacao === 'cancelada') return 'cancelada';
  if (r.saidaVoltaId) {
    var s = B12.DB.saidas.filter(function (x) { return x.id === r.saidaVoltaId; })[0];
    return 'volta marcada' + (s ? ' às ' + s.hora : '');
  }
  if (r.situacao === 'confirmada') {
    var i = B12.DB.saidas.filter(function (x) { return x.id === r.saidaId; })[0];
    return 'confirmada' + (i ? ' · saída ' + i.hora : '');
  }
  return 'aguardando a B12';
};

/* ------------------------------------------------------------------- saídas */
/* A grade padrão: o que a lancha faz todo dia quando ninguém mudou nada.
   Um dia sem escala própria ganha a grade na hora em que alguém olha para ele. */
/* A ida sai em horário de tabela. A VOLTA não: o Dhalsin monta as buscas da
   Ilha na véspera, olhando quem está lá e como está o mar. Por isso o dia
   nasce com as idas prontas e as voltas em aberto — e o app diz isso ao
   passageiro em vez de inventar horário que pode não existir. */
/* Sugestões para ele tocar, dos DOIS lados. Nada disto vira saída sozinho:
   quem cria horário é ele, na véspera (24/11/2026). */
B12.GRADE_PADRAO = { ida: ['08:30','10:00','11:30','13:00','15:00','17:00'],
                     voltaSugerida: ['09:30','12:00','16:00','18:00'], vagas: B12.CAPACIDADE };
/* 24/11/2026. Ele mandou um retrato com DOZE saídas de ida num dia: 08:30,
   08:30, 10:00, 10:00… cada horário duplicado. E disse, na mesma hora:
   "HORÁRIO DE IDA É LIVRE, NÃO TEM DEFINIÇÃO".

   As duas coisas tinham a mesma raiz. A trava desta função ("já existe saída
   neste dia? então não cria") só enxergava ESTE aparelho. Com a nuvem ligada,
   o tablet do balcão e o celular dele montavam o mesmo dia, cada um com ids
   próprios, e a sincronia juntava os dois: seis viravam doze. Com três
   aparelhos, dezoito.

   Parar de inventar a grade resolve o defeito e atende o pedido ao mesmo
   tempo: dia nasce vazio, dos dois lados. A ida é livre como a volta sempre
   foi — ele monta na véspera, olhando quem tem e como está o mar. Os
   horários de tabela continuam existindo como SUGESTÃO para ele tocar em vez
   de digitar, em Horário de travessia. */
B12.materializarDia = function () { return false; };

/* Limpa o estrago que a grade automática já fez: horário repetido no mesmo
   dia e sentido. Fica o que tem passageiro; entre dois vazios, fica o mais
   antigo (é o que os outros aparelhos provavelmente já conhecem). */
B12.limparSaidasRepetidas = function () {
  var vistos = {}, fora = [];
  function peso(s) {
    return B12.DB.reservas.filter(function (r) {
      return !r.apagado && (r.saidaId === s.id || r.saidaVoltaId === s.id); }).length;
  }
  B12.DB.saidas.slice().sort(function (a, b) {
    return String(a.id) < String(b.id) ? -1 : 1; }).forEach(function (s) {
    var k = s.data + '|' + s.sentido + '|' + s.hora;
    var ja = vistos[k];
    if (!ja) { vistos[k] = s; return; }
    /* o que carrega gente fica; o outro sai */
    if (peso(s) > peso(ja)) { fora.push(ja.id); vistos[k] = s; }
    else fora.push(s.id);
  });
  if (!fora.length) return { ok: true, tirados: 0 };
  B12.DB.saidas = B12.DB.saidas.filter(function (s) { return fora.indexOf(s.id) < 0; });
  B12.DB.reservas.forEach(function (r) {
    if (fora.indexOf(r.saidaId) >= 0) r.saidaId = null;
    if (fora.indexOf(r.saidaVoltaId) >= 0) r.saidaVoltaId = null;
  });
  B12.salvar();
  return { ok: true, tirados: fora.length };
};
/* os horários sugeridos, para o Dhalsin tocar em vez de digitar */
B12.voltasSugeridas = function () {
  var g = B12.DB.ajustes.grade || {};
  return g.voltaSugerida || g.volta || B12.GRADE_PADRAO.voltaSugerida;
};
/* quem já está marcado em algum horário daquele dia */
B12.voltasDoDia = function (iso) { return B12.saidasDoDia(iso, 'volta'); };
/* Abre (ou refaz) as buscas de um dia. Horário com gente marcada nunca some:
   apagar por engano o horário de quem já confirmou seria o pior estrago. */
/* Abre (ou refaz) os horários de um dia, num sentido. Horário com gente
   marcada nunca some: apagar por engano quem já confirmou seria o pior
   estrago que este app pode fazer. */
B12.abrirSaidas = function (iso, sentido, horas, opc) {
  opc = opc || {};
  sentido = sentido === 'ida' ? 'ida' : 'volta';
  var campo = sentido === 'ida' ? 'saidaId' : 'saidaVoltaId';

  var limpas = (horas || []).map(function (h) { return String(h || '').trim(); })
    .filter(function (h) { return /^\d{1,2}:\d{2}$/.test(h); })
    .map(function (h) { return h.length === 4 ? '0' + h : h; });
  limpas = limpas.filter(function (h, i) { return limpas.indexOf(h) === i; }).sort();
  if (!limpas.length) return { erro: 'Informe pelo menos um horário, no formato 16:00.' };

  var g = B12.DB.ajustes.grade || B12.GRADE_PADRAO;
  var jaTem = B12.DB.saidas.filter(function (s) { return s.data === iso && s.sentido === sentido; });
  var comGente = [], removidas = 0;
  jaTem.forEach(function (s) {
    var gente = B12.DB.reservas.some(function (r) { return r[campo] === s.id; }) || s.ocupadas > 0;
    if (gente) { comGente.push(s.hora); return; }
    if (limpas.indexOf(s.hora) < 0) {
      B12.DB.saidas = B12.DB.saidas.filter(function (x) { return x.id !== s.id; });
      removidas++;
    }
  });
  var criadas = 0;
  limpas.forEach(function (h) {
    if (B12.DB.saidas.some(function (s) { return s.data === iso && s.sentido === sentido && s.hora === h; })) return;
    B12.DB.saidas.push({ id: novoId('sd'), data: iso, hora: h, sentido: sentido,
      destino: sentido === 'ida' ? (opc.destino || 'Brasília') : 'Pontal do Sul',
      embarcacao: opc.embarcacao || 'l01', marinheiro: opc.marinheiro || '',
      vagas: Number(opc.vagas) || g.vagas || B12.CAPACIDADE, ocupadas: 0, grade: false });
    criadas++;
  });
  B12.salvar();
  return { ok: true, sentido: sentido, criadas: criadas, removidas: removidas, mantidas: comGente,
           total: B12.saidasDoDia(iso, sentido).length };
};
B12.abrirVoltas = function (iso, horas, opc) { return B12.abrirSaidas(iso, 'volta', horas, opc); };
B12.abrirIdas   = function (iso, horas, opc) { return B12.abrirSaidas(iso, 'ida',   horas, opc); };
/* os sugeridos, para o Dhalsin tocar em vez de digitar */
B12.idasSugeridas = function () {
  var g = B12.DB.ajustes.grade || {};
  return g.ida || B12.GRADE_PADRAO.ida;
};

B12.saidasDoDia = function (iso, sentido) {
  return B12.DB.saidas.filter(function (s) {
    return s.data === iso && (!sentido || s.sentido === sentido);
  }).sort(function(a,b){ return a.hora < b.hora ? -1 : 1; });
};

/* achar uma reserva pelo código + 4 últimos números do WhatsApp */
B12.acharReserva = function (cod, zap4) {
  var c = String(cod || '').toUpperCase().replace(/\s/g, '');
  if (/^\d{4}$/.test(c)) c = 'B12-' + c;
  var z = String(zap4 || '').replace(/\D/g, '').slice(-4);
  var r = B12.DB.reservas.filter(function (x) {
    return x.cod === c && String(x.zap || '').replace(/\D/g, '').slice(-4) === z;
  })[0];
  if (r) { r.recuperada = true; B12.salvar(); }
  return r || null;
};

/* A lupa do painel: acha pelo código (com ou sem o "B12-"), pelo nome,
   pelo WhatsApp ou pela placa. O código é o caminho curto do balcão. */
B12.buscarReservas = function (termo) {
  var t = String(termo || '').trim();
  if (t.length < 2) return [];
  var alvo = t.toUpperCase().replace(/\s+/g, ' ');
  var so = alvo.replace(/[^A-Z0-9]/g, '');          /* "b12 3172" e "B12-3172" viram o mesmo */
  var dig = t.replace(/\D/g, '');
  var achados = B12.DB.reservas.filter(function (r) {
    var cod = String(r.cod || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (so && cod.indexOf(so) >= 0) return true;
    if (dig.length >= 3 && cod.indexOf(dig) >= 0) return true;
    if (String(r.nome || '').toUpperCase().indexOf(alvo) >= 0) return true;
    if (dig.length >= 4 && String(r.zap || '').replace(/\D/g, '').indexOf(dig) >= 0) return true;
    if (so.length >= 3 && String(r.placa || '').toUpperCase().replace(/[^A-Z0-9]/g, '').indexOf(so) >= 0) return true;
    return false;
  });
  /* código exato primeiro, depois a viagem mais próxima de hoje */
  var hoje = B12.hoje();
  return achados.sort(function (a, b) {
    var ea = String(a.cod||'').toUpperCase().replace(/[^A-Z0-9]/g,'') === so ? 0 : 1;
    var eb = String(b.cod||'').toUpperCase().replace(/[^A-Z0-9]/g,'') === so ? 0 : 1;
    if (ea !== eb) return ea - eb;
    function longe(d) {
      if (!d) return 9e9;
      return Math.abs(new Date(d + 'T12:00') - new Date(hoje + 'T12:00'));
    }
    return longe(a.ida) - longe(b.ida);
  }).slice(0, 12);
};


/* ============================================================================
   ENTRADA DE DADOS — tudo o que o Dhalsin e a equipe digitam
   Cada função guarda, devolve o registro criado e reflete no financeiro quando
   for o caso. Nenhuma tela grava direto: passa por aqui.
   ========================================================================== */

function novoId(pref) { return pref + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
B12.novoId = novoId;

/* --------------------------------------------------------------- clientes */
B12.cpfValido = function (v) {
  var d = String(v || '').replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  function dv(n) { var t = 0; for (var i = 0; i < n; i++) t += +d[i] * (n + 1 - i);
    var r = (t * 10) % 11; return r === 10 ? 0 : r; }
  return dv(9) === +d[9] && dv(10) === +d[10];
};
B12.cpfBonito = function (v) {
  var d = String(v || '').replace(/\D/g, '');
  return d.length === 11 ? d.slice(0,3) + '.' + d.slice(3,6) + '.' + d.slice(6,9) + '-' + d.slice(9) : '';
};

/* Uma pessoa, uma ficha. A chave é o WhatsApp: se já existe ficha com o mesmo
   número, atualiza ela em vez de criar outra. Campo vazio nunca apaga o que já
   estava preenchido (a reserva pelo app não traz Instagram, e não deve sumir). */
B12.acharClientePorWhats = function (whats) {
  var z = String(whats || '').replace(/\D/g, ''); if (!z) return null;
  return B12.DB.clientes.filter(function (x) { return x.whats === z; })[0] || null;
};
B12.salvarCliente = function (c) {
  if (!c.nome || !String(c.nome).trim()) return { erro: 'O nome é obrigatório.' };
  var zap = String(c.whats || '').replace(/\D/g, '');
  if (zap && zap.length < 10) return { erro: 'O WhatsApp parece incompleto.' };
  var cpf = String(c.cpf || '').replace(/\D/g, '');
  if (cpf && !B12.cpfValido(cpf)) return { erro: 'Esse CPF não confere. Confira os números.' };

  var ja = (c.id && B12.DB.clientes.filter(function (x) { return x.id === c.id; })[0]) ||
           (!c.id && B12.acharClientePorWhats(zap));
  var reg = ja || { id: novoId('cl'), criadoEm: new Date().toISOString(), gasto: 0, viagens: 0 };
  function fica(novo, velho) { var v = String(novo == null ? '' : novo).trim(); return v || velho || ''; }
  reg.nome = fica(c.nome, reg.nome);
  reg.whats = zap || reg.whats || '';
  reg.email = fica(c.email, reg.email).toLowerCase();
  reg.instagram = fica(c.instagram, reg.instagram).replace(/^@/, '');
  reg.cpf = cpf || reg.cpf || '';
  reg.pousada = fica(c.pousada, reg.pousada);
  reg.cidade = fica(c.cidade, reg.cidade);
  reg.obs = c.obs != null ? String(c.obs).trim() : (reg.obs || '');
  if (c.aceitaOfertas) { reg.aceitaOfertas = true; reg.consentidoEm = reg.consentidoEm || new Date().toISOString(); }
  else if (c.aceitaOfertas === false && c.id) { reg.aceitaOfertas = false; reg.consentidoEm = null; }
  reg.origem = reg.origem || c.origem || 'balcao';
  reg.atualizadoEm = new Date().toISOString();
  if (!ja) B12.DB.clientes.unshift(reg);
  B12.salvar();
  return { ok: true, cliente: reg, jaExistia: !!ja };
};
B12.buscarClientes = function (termo) {
  var t = String(termo || '').trim().toLowerCase();
  if (!t) return B12.DB.clientes.slice(0, 60);
  return B12.DB.clientes.filter(function (c) {
    return (c.nome + ' ' + c.whats + ' ' + c.email + ' ' + c.instagram + ' ' + (c.pousada||''))
      .toLowerCase().indexOf(t) >= 0;
  }).slice(0, 60);
};
/* ------------------------------------------------------- fidelidade
   Ponto sai de dinheiro gasto, e a faixa sai do ponto. A regra mora no
   banco para o Dhalsin poder mexer sem me chamar. */
B12.fidelidade = function () {
  var f = B12.DB.ajustes.fidelidade;
  if (!f) return JSON.parse(JSON.stringify(B12.FIDELIDADE));
  /* quem salvou as regras antes do bônus existir não perde o presente */
  if (f.pontosInstalacao == null) f.pontosInstalacao = B12.FIDELIDADE.pontosInstalacao;
  if (f.publico == null) f.publico = B12.FIDELIDADE.publico;
  return f;
};
B12.salvarFidelidade = function (v) {
  var rpp = Number(String(v.reaisPorPonto).replace(',', '.')) || 0;
  if (rpp <= 0) return { erro: 'Quantos reais valem 1 ponto? Informe um número maior que zero.' };
  var faixas = (v.faixas || []).map(function (f) {
    return { nome: String(f.nome || '').trim(), de: Math.max(0, Math.round(Number(f.de) || 0)),
             mimo: String(f.mimo || '').trim() };
  }).filter(function (f) { return f.nome; });
  if (!faixas.length) return { erro: 'Deixe pelo menos uma faixa com nome.' };
  faixas.sort(function (a, b) { return a.de - b.de; });
  if (faixas[0].de !== 0) return { erro: 'A primeira faixa precisa começar em 0 ponto.' };
  for (var i = 1; i < faixas.length; i++) {
    if (faixas[i].de === faixas[i-1].de) {
      return { erro: 'Duas faixas começam em ' + faixas[i].de + ' pontos. Cada faixa precisa de um número.' };
    }
  }
  var bon = Math.max(0, Math.round(Number(v.pontosInstalacao) || 0));
  B12.DB.ajustes.fidelidade = { ligada: v.ligada !== false, publico: !!v.publico,
    reaisPorPonto: rpp, pontosInstalacao: bon, validadeMeses: 0, faixas: faixas };
  B12.salvar();
  return { ok: true };
};
B12.pontosDe = function (gasto) {
  var f = B12.fidelidade();
  return Math.floor((gasto || 0) / f.reaisPorPonto);
};
B12.faixaDe = function (pontos) {
  var f = B12.fidelidade(), atual = f.faixas[0] || { nome:'—', de:0, mimo:'' }, prox = null;
  f.faixas.forEach(function (x) {
    if (pontos >= x.de) atual = x;
    else if (!prox) prox = x;
  });
  return { faixa: atual, proxima: prox,
           faltam: prox ? Math.max(0, prox.de - pontos) : 0,
           /* quanto andou dentro da faixa, de 0 a 1, para a barrinha */
           andado: prox ? Math.min(1, (pontos - atual.de) / Math.max(1, prox.de - atual.de)) : 1 };
};

/* ---------------------------------------------- a ficha completa do cliente
   Tudo o que o Dhalsin precisa para decidir um mimo: quanto entrou, em quê,
   desde quando, com que frequência, e o que ainda está em aberto. */
/* --------------------------------------------------------- o clube, do lado de quem viaja
   Esta é a conta do aparelho da pessoa: o que ela reservou por aqui e o
   presente por ter instalado o app. O saldo que vale é o da B12 — enquanto
   a nuvem não estiver ligada, este é o dela e não conversa com o painel. */
function meu() {
  if (!B12.DB.meu) B12.DB.meu = { instalouEm: null, abriuEm: null, aberturas: 0 };
  return B12.DB.meu;
}
B12.meu = meu;
B12.marcarInstalado = function () {
  var m = meu();
  if (m.instalouEm) return false;
  m.instalouEm = new Date().toISOString();
  B12.salvar();
  return true;
};
B12.marcarAbertura = function () {
  var m = meu(), hoje = B12.hoje();
  if (m.abriuEm === hoje) return;
  m.abriuEm = hoje; m.aberturas = (m.aberturas || 0) + 1;
  B12.salvar();
};
/* o extrato de quem viaja: uma linha por coisa que deu ponto */
B12.meusPontos = function () {
  var f = B12.fidelidade();
  var linhas = [], total = 0;

  var m = meu();
  if (m.instalouEm) {
    var b = Math.max(0, Number(f.pontosInstalacao) || 0);
    if (b) {
      linhas.push({ quando: String(m.instalouEm).slice(0, 10),
                    o_que: m.cadastradoEm ? 'Entrou no Clube B12' : 'Instalou o app da B12',
                    pontos: b, tipo: 'bonus' });
      total += b;
    }
  }
  B12.minhasReservas().forEach(function (r) {
    var v = r.pago ? (r.total || 0) : 0;      /* ponto entra quando a viagem é paga */
    var p = Math.floor(v / f.reaisPorPonto);
    if (p > 0) {
      linhas.push({ quando: r.ida, o_que: 'Travessia ' + r.cod, pontos: p, tipo: 'viagem' });
      total += p;
    } else if (!r.pago && (r.total || r.aReceber)) {
      linhas.push({ quando: r.ida, o_que: 'Travessia ' + r.cod, pontos: 0, tipo: 'espera',
                    nota: 'os pontos entram quando você pagar na saída' });
    }
  });
  linhas.sort(function (a, b) { return String(b.quando).localeCompare(String(a.quando)); });

  var ff = B12.faixaDe(total);
  return { ligada: f.ligada !== false, publico: !!f.publico, pontos: total, linhas: linhas,
           faixa: ff.faixa, proxima: ff.proxima, faltam: ff.faltam, andado: ff.andado,
           faixas: f.faixas, reaisPorPonto: f.reaisPorPonto,
           bonusInstalacao: Math.max(0, Number(f.pontosInstalacao) || 0),
           instalado: !!m.instalouEm, cadastrado: !!m.cadastradoEm,
           /* quanto gastar para chegar na próxima faixa */
           faltaGastar: ff.proxima ? ff.faltam * f.reaisPorPonto : 0 };
};

/* ------------------------------------------------- o cadastro de quem viaja
   Do lado do turista há uma ficha só: a dele. Fica no mesmo lugar dos
   clientes para que, ligada a nuvem, ela suba sem conversão nenhuma. */
B12.meuCadastro = function () {
  var id = meu().clienteId;
  if (!id) return null;
  return B12.DB.clientes.filter(function (c) { return c.id === id; })[0] || null;
};
B12.salvarMeuCadastro = function (d) {
  var m = meu(), novo = !m.clienteId;
  var r = B12.salvarCliente({ id: m.clienteId || null, nome: d.nome, whats: d.whats,
    email: d.email, instagram: d.instagram, cidade: d.cidade,
    aceitaOfertas: !!d.aceitaOfertas, origem: 'app' });
  if (r.erro) return r;
  m.clienteId = r.cliente.id;
  if (!m.cadastradoEm) m.cadastradoEm = new Date().toISOString();
  /* cadastrar também vale o presente: quem se cadastra no navegador não
     perde o bônus por ainda não ter posto o ícone na tela de início */
  if (!m.instalouEm) m.instalouEm = m.cadastradoEm;
  B12.salvar();
  return { ok: true, novo: novo, cliente: r.cliente };
};

B12.dadosCliente = function (id) {
  var c = B12.DB.clientes.filter(function (x) { return x.id === id; })[0];
  if (!c) return null;
  var L = B12.DB.lancamentos.filter(function (l) { return l.clienteId === id && l.tipo === 'entrada'; });
  var R = B12.DB.reservas.filter(function (r) { return r.clienteId === id; });

  var gastoLanc = L.reduce(function (s, l) { return s + l.valor; }, 0);
  var gasto = Math.max(gastoLanc, c.gasto || 0);          /* a planilha antiga também conta */
  var viagens = Math.max(L.length, c.viagens || 0);

  /* por onde o dinheiro entrou */
  var porCat = {};
  L.forEach(function (l) { porCat[l.cat] = (porCat[l.cat] || 0) + l.valor; });
  var cats = Object.keys(porCat).map(function (k) { return { cat: k, valor: porCat[k] }; })
    .sort(function (a, b) { return b.valor - a.valor; });

  /* por ano, para ver se a pessoa sumiu */
  var porAno = {};
  L.forEach(function (l) { var a = String(l.data).slice(0, 4); porAno[a] = (porAno[a] || 0) + l.valor; });
  var anos = Object.keys(porAno).sort().reverse()
    .map(function (a) { return { ano: a, valor: porAno[a] }; });

  var datas = L.map(function (l) { return l.data; })
    .concat(R.map(function (r) { return r.ida; })).filter(Boolean).sort();
  var primeira = datas[0] || null, ultima = datas[datas.length - 1] || null;
  var hoje = B12.hoje();
  function diasAte(d) {
    if (!d) return null;
    return Math.round((new Date(hoje + 'T12:00') - new Date(d + 'T12:00')) / 86400000);
  }

  /* quanto ainda está em aberto, somando as reservas não pagas */
  var aberto = 0;
  R.forEach(function (r) {
    var cc = B12.contaDaReserva(r.id);
    if (cc && !(cc.jaPago && !cc.estacionamento)) aberto += cc.total;
  });

  /* onde costuma ficar e para onde costuma ir */
  function maisUsado(lista) {
    var m = {}, melhor = null;
    lista.filter(Boolean).forEach(function (v) { m[v] = (m[v] || 0) + 1;
      if (!melhor || m[v] > m[melhor]) melhor = v; });
    return melhor;
  }

  /* 12/11/2026 — BUG: procurava o carro por `v.zap`, e no pátio o campo
     chama `whats`. Resultado: `carros` vinha sempre vazio, a ficha nunca
     mostrava placa nenhuma e "diárias" dava zero para todo mundo. Agora
     procura pelo id do cliente primeiro — que é o laço certo — e cai no
     WhatsApp só para os registros antigos, que não tinham id. */
  var meuZap = String(c.whats || '').replace(/\D/g, '');
  var carros = (B12.DB.patio || []).filter(function (v) {
    if (v.clienteId && c.id) return v.clienteId === c.id;
    return meuZap && String(v.whats || v.zap || '').replace(/\D/g, '') === meuZap;
  });
  /* o extrato do pátio: cada estadia com quantas diárias rendeu */
  var patioLista = carros.map(function (v) {
    var fim = v.saidaReal || v.saidaPrevista || null;
    return { placa: v.placa, modelo: v.modelo, entrada: v.entrada, saida: fim,
             aberto: !v.saidaReal,
             diarias: fim && fim >= v.entrada ? B12.diasEntre(v.entrada, fim) : null,
             valor: v.valorPago || 0, pago: !!v.pago };
  }).sort(function (a, b) { return (b.entrada || '').localeCompare(a.entrada || ''); });
  var diariasTotal = patioLista.reduce(function (s, x) { return s + (x.diarias || 0); }, 0);

  /* o extrato das travessias: uma linha por viagem */
  var travessias = R.map(function (r) {
    var lan = (B12.DB.lancamentos || []).filter(function (l) { return l.id === r.lancamentoId; })[0];
    return { data: r.ida, volta: r.volta || null, pax: r.pax || 1, criancas: r.criancas || 0,
             destino: r.destino || '', produto: r.produto || '', cod: r.cod || '',
             valor: lan ? lan.valor : (r.total || 0), situacao: r.situacao || 'pedida' };
  }).sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });

  var pontos = B12.pontosDe(gasto), f = B12.faixaDe(pontos);
  return {
    cliente: c, gasto: gasto, viagens: viagens, reservas: R.length,
    ticket: viagens ? Math.round(gasto / viagens) : 0,
    primeira: primeira, ultima: ultima,
    diasSemVir: diasAte(ultima), diasDeCasa: diasAte(primeira),
    cats: cats, anos: anos, aberto: Math.round(aberto * 100) / 100,
    pousada: c.pousada || maisUsado(R.map(function (r) { return r.pousada; })),
    destino: maisUsado(R.map(function (r) { return r.destino; })),
    pessoasTipicas: R.length ? Math.round(R.reduce(function (s, r) { return s + (r.pax || 1); }, 0) / R.length) : 0,
    placas: carros.map(function (v) { return v.placa; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }),
    estadiasPatio: carros.length, diariasPatio: diariasTotal,
    patioLista: patioLista, travessias: travessias,
    pontos: pontos, faixa: f.faixa, proxima: f.proxima, faltam: f.faltam, andado: f.andado,
    lista: L, reservasLista: R
  };
};

/* a lista da aba, já com gasto, pontos e faixa — é por aqui que o painel ordena */
B12.clientesComResumo = function (termo, ordem) {
  var base = B12.buscarClientes(termo).map(function (c) {
    var h = B12.histCliente(c.id);
    var pontos = B12.pontosDe(h.gasto);
    return { cliente: c, gasto: h.gasto, viagens: h.viagens, pontos: pontos,
             faixa: B12.faixaDe(pontos).faixa };
  });
  var como = {
    gasto:   function (a, b) { return b.gasto - a.gasto; },
    viagens: function (a, b) { return b.viagens - a.viagens; },
    nome:    function (a, b) { return a.cliente.nome.localeCompare(b.cliente.nome, 'pt'); },
    novos:   function (a, b) { return String(b.cliente.criadoEm||'').localeCompare(String(a.cliente.criadoEm||'')); }
  };
  return base.sort(como[ordem] || como.gasto);
};

B12.apagarCliente = function (id) {
  /* a pessoa tem direito de sumir: some o contato, o histórico fica sem nome */
  B12.DB.clientes = B12.DB.clientes.filter(function (c) { return c.id !== id; });
  B12.DB.lancamentos.forEach(function (l) {
    if (l.clienteId === id) { l.clienteId = null; l.desc = l.desc + ' (cliente apagado)'; }
  });
  B12.salvar();
};
B12.histCliente = function (id) {
  var L = B12.DB.lancamentos.filter(function (l) { return l.clienteId === id && l.tipo === 'entrada'; });
  var R = B12.DB.reservas.filter(function (r) { return r.clienteId === id; });
  var c = B12.DB.clientes.filter(function (x) { return x.id === id; })[0] || {};
  return { viagens: Math.max(L.length, c.viagens || 0), reservas: R.length,
           gasto: Math.max(L.reduce(function (s, l) { return s + l.valor; }, 0), c.gasto || 0),
           lista: L, ultimaReserva: R[0] || null };
};

/* ------------------------------------------------------------ lançamentos */
/* Um só caminho para entrada e saída. `investimento` separa compra de barco
   de custo de operar — sem isso o lucro do mês mente. */
B12.salvarLancamento = function (l) {
  var v = Number(String(l.valor).replace(/\./g, '').replace(',', '.')) || 0;
  if (v <= 0) return { erro: 'Informe um valor maior que zero.' };
  if (!l.data) return { erro: 'Informe a data.' };
  if (!l.cat) return { erro: 'Escolha a categoria.' };
  var ja = l.id && B12.DB.lancamentos.filter(function (x) { return x.id === l.id; })[0];
  var reg = ja || { id: novoId('l'), criadoEm: new Date().toISOString() };
  reg.data = l.data;
  reg.tipo = l.tipo === 'entrada' ? 'entrada' : 'saida';
  reg.cat = l.cat;
  reg.centro = l.centro || 'Administrativo';
  reg.desc = String(l.desc || l.cat).trim();
  reg.valor = Math.round(v * 100) / 100;
  reg.pg = l.pg || 'pix';
  reg.responsavel = l.responsavel || '';
  reg.embarcacao = l.embarcacao || '';
  reg.clienteId = l.clienteId || null;
  reg.investimento = !!l.investimento;
  reg.obs = String(l.obs || '').trim();
  reg.origem = ja ? reg.origem : 'mao';
  if (!ja) B12.DB.lancamentos.unshift(reg);
  B12.salvar();
  return { ok: true, lancamento: reg };
};
B12.apagarLancamento = function (id) {
  B12.DB.lancamentos = B12.DB.lancamentos.filter(function (l) { return l.id !== id; });
  B12.salvar();
};
/* o último lançamento de uma categoria, para o botão "repetir" */
B12.ultimoDe = function (cat) {
  return B12.DB.lancamentos.filter(function (l) { return l.cat === cat && l.origem === 'mao'; })
    .sort(function (a, b) { return a.data < b.data ? 1 : -1; })[0] || null;
};

/* ------------------------------------------------------------- manutenção */
B12.salvarManutencao = function (m) {
  var v = Number(String(m.valor).replace(/\./g, '').replace(',', '.')) || 0;
  if (!m.descricao || !String(m.descricao).trim()) return { erro: 'Descreva o que foi feito.' };
  if (v <= 0) return { erro: 'Informe o valor.' };
  var reg = {
    id: novoId('mn'), data: m.data || B12.hoje(),
    embarcacao: m.embarcacao || 'l01',
    tipo: m.tipo || 'corretiva',           /* preventiva · corretiva · investimento */
    descricao: String(m.descricao).trim(),
    pecas: String(m.pecas || '').trim(),
    fornecedor: String(m.fornecedor || '').trim(),
    valor: Math.round(v * 100) / 100,
    horasMotor: Number(m.horasMotor) || null,
    proxima: m.proxima || '',
    criadoEm: new Date().toISOString()
  };
  B12.DB.manutencoes.unshift(reg);
  /* toda manutenção vira saída no financeiro, sem digitar duas vezes */
  B12.salvarLancamento({
    data: reg.data, tipo: 'saida',
    cat: reg.tipo === 'investimento' ? 'Compras e fornecedores' : 'Manutenção',
    centro: 'Lancha',
    desc: reg.descricao + (reg.pecas ? ' · ' + reg.pecas : ''),
    valor: reg.valor, pg: m.pg || 'pix', embarcacao: reg.embarcacao,
    investimento: reg.tipo === 'investimento'
  });
  /* se marcou a próxima revisão, já entra como conta a pagar prevista */
  if (reg.proxima) {
    B12.DB.contas.push({ id: novoId('c'), tipo: 'pagar',
      desc: 'Revisão prevista · ' + reg.descricao, valor: reg.valor,
      venc: reg.proxima, cat: 'Manutenção', centro: 'Lancha', paga: false, avisar: true });
  }
  B12.salvar();
  return { ok: true, manutencao: reg };
};
B12.resumoManutencao = function () {
  var M = B12.DB.manutencoes;
  var r = { total: 0, investimento: 0, preventiva: 0, corretiva: 0, ultima: null, proxima: null };
  M.forEach(function (m) {
    r.total += m.valor;
    r[m.tipo] = (r[m.tipo] || 0) + m.valor;
    if (!r.ultima || m.data > r.ultima.data) r.ultima = m;
    if (m.proxima && (!r.proxima || m.proxima < r.proxima)) r.proxima = m.proxima;
  });
  return r;
};

/* ---------------------------------------------------------- estacionamento */
/* O pátio é operação diária: carro entra, fica N diárias, sai e paga. */
B12.entradaPatio = function (v) {
  var placa = String(v.placa || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (placa.length < 6) return { erro: 'Placa incompleta.' };
  if (B12.DB.patio.some(function (x) { return x.placa === placa && !x.saidaReal; }))
    return { erro: 'Esse carro já está no pátio.' };
  var entrada = v.entrada || B12.hoje();
  var hora = v.hora || B12.horaBR(new Date().toISOString());
  var reg = {
    id: novoId('pt'), placa: placa,
    modelo: String(v.modelo || '').trim(),
    cor: String(v.cor || '').trim(),
    clienteId: v.clienteId || null,
    nome: String(v.nome || '').trim(),
    whats: String(v.whats || '').replace(/\D/g, ''),
    entrada: entrada,                              /* a data */
    entradaEm: B12.instante(entrada, hora),        /* o instante, para a regra de 24h */
    saidaPrevista: v.saidaPrevista || '',
    vaga: String(v.vaga || '').trim(),
    diaria: Number(v.diaria) || B12.DB.ajustes.diaria,
    /* 24/11/2026, pedido dele: "deixar espaço pra pôr o valor combinado do
       estacionamento na mão, pois são preços feitos diferentes na hora".
       Combinado > 0 manda na conta inteira do carro: não é diária vezes dia,
       é o que foi acertado no balcão. Vazio = volta a contar pela tabela. */
    combinado: Math.max(0, Number(v.combinado) || 0),
    saidaReal: null, saidaEm: null, pago: false, valorPago: 0,
    pagoNaEntrada: 0, pgEntrada: null,
    criadoEm: new Date().toISOString()
  };
  /* cobrar na chegada: paga o previsto agora; na saída acerta a diferença, se houver */
  var cobrarAgora = v.cobrarAgora != null ? !!v.cobrarAgora : (B12.DB.ajustes.patio.cobranca === 'chegada');
  if (cobrarAgora) {
    var prev = reg.saidaPrevista ? B12.diariasDe(reg, B12.instante(reg.saidaPrevista, hora)) : 1;
    reg.pagoNaEntrada = prev * reg.diaria; reg.pgEntrada = v.pg || 'pix'; reg.diariasPrevistas = prev;
    B12.salvarLancamento({ data: entrada, tipo: 'entrada', cat: 'Estacionamento', centro: 'Estacionamento',
      desc: 'Placa ' + placa + ' · ' + prev + (prev > 1 ? ' diárias' : ' diária') + ' pagas na chegada',
      valor: reg.pagoNaEntrada, pg: reg.pgEntrada, clienteId: reg.clienteId });
  }
  B12.DB.patio.unshift(reg);
  B12.salvar();
  return { ok: true, veiculo: reg };
};
B12.diariasDe = function (reg, ate) {
  var cfg = B12.DB.ajustes.patio || { regra: 'dia', tolerancia: 60 };
  /* `ate` pode ser uma data (AAAA-MM-DD) ou um instante ISO; sem ele, é agora ou a saída registrada */
  var fimIso = ate ? (ate.length === 10 ? B12.instante(ate, B12.horaBR(reg.entradaEm) || '12:00') : ate)
                   : (reg.saidaEm || (reg.saidaReal ? B12.instante(reg.saidaReal, '12:00') : new Date().toISOString()));
  if (cfg.regra === '24h' && reg.entradaEm) {
    var ms = new Date(fimIso) - new Date(reg.entradaEm) - (cfg.tolerancia || 0) * 60000;
    return Math.max(1, Math.ceil(ms / 86400000));
  }
  var fimData = fimIso.slice(0, 10) === fimIso ? fimIso : (function () { var d = new Date(fimIso);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); 
  })();
  /* o dia da chegada e o da partida contam os dois: 25 → 27 são 3 diárias.
     Ver a explicação longa em B12.diarias. */
  var d = (new Date(fimData + 'T12:00') - new Date(reg.entrada + 'T12:00')) / 86400000;
  return Math.max(1, Math.round(d) + 1);
};
/* a conta de um carro: diárias até agora (ou até a saída), o que já foi pago e o que resta */
B12.valorPatio = function (reg, ate) {
  var dias = B12.diariasDe(reg, ate);
  var combinado = Math.max(0, Number(reg.combinado) || 0);
  var total = combinado > 0 ? combinado : dias * reg.diaria;
  var pago = reg.pagoNaEntrada || 0;
  return { dias: dias, total: total, pago: pago, resta: Math.max(0, total - pago),
           credito: Math.max(0, pago - total), combinado: combinado };
};
/* 24/11/2026, "isso precisa ser editável sempre": a saída mostrava "A cobrar
   agora R$ 400" como número fechado, sem onde mexer. Mas é justamente no
   portão que o preço se acerta — o carro ficou um dia a mais, foi feriado,
   era cliente de pousada parceira. `valor` vindo preenchido manda na cobrança;
   vindo vazio, vale a conta de sempre. */
B12.saidaPatio = function (id, pg, hora, valor) {
  var reg = B12.DB.patio.filter(function (x) { return x.id === id; })[0];
  if (!reg) return { erro: 'Veículo não encontrado.' };
  if (reg.saidaReal) return { erro: 'Esse carro já saiu.' };
  var mao = !(valor === undefined || valor === null || valor === '');
  var cobrar = mao ? Number(valor) : 0;
  if (mao && !(cobrar >= 0)) return { erro: 'O valor a cobrar não pode ser negativo.' };

  reg.saidaReal = B12.hoje();
  reg.saidaEm = B12.instante(reg.saidaReal, hora || B12.horaBR(new Date().toISOString()));
  var c = B12.valorPatio(reg);
  if (!mao) cobrar = c.resta;
  var mudouAMao = mao && Math.abs(cobrar - c.resta) > 0.009;

  reg.valorPago = c.pago + cobrar;
  reg.pago = true; reg.diariasCobradas = c.dias;
  /* o combinado passa a ser o que foi cobrado de verdade: assim a tela do
     carro, o relatório e a conta continuam contando a mesma história depois. */
  if (mudouAMao) reg.combinado = reg.valorPago;
  if (cobrar > 0) B12.salvarLancamento({
    data: reg.saidaReal, tipo: 'entrada', cat: 'Estacionamento', centro: 'Estacionamento',
    desc: 'Placa ' + reg.placa + ' · ' + c.dias + (c.dias > 1 ? ' diárias' : ' diária') +
          (c.combinado > 0 || mudouAMao ? ' · valor combinado' : '') +
          (c.pago ? ' · acerto na saída' : ''),
    valor: cobrar, pg: pg || 'pix', clienteId: reg.clienteId
  });
  B12.salvar();
  return { ok: true, veiculo: reg, dias: c.dias, valor: cobrar, total: reg.valorPago,
           credito: mudouAMao ? Math.max(0, c.pago - reg.valorPago) : c.credito,
           peloCalculo: c.resta, aMao: mudouAMao };
};
B12.patioHoje = function () {
  return B12.DB.patio.filter(function (v) { return !v.saidaReal; })
    .sort(function (a, b) { return a.entrada < b.entrada ? -1 : 1; });
};
B12.patioResumo = function () {
  var dentro = B12.patioHoje();
  var aReceber = dentro.reduce(function (s, v) { return s + B12.valorPatio(v).resta; }, 0);
  var vencendo = dentro.filter(function (v) {
    return v.saidaPrevista && v.saidaPrevista <= B12.hoje(); });
  return { dentro: dentro.length, aReceber: Math.round(aReceber), vencendo: vencendo };
};

/* o endereço onde o app está servido agora: vai dentro da mensagem de WhatsApp */
B12.enderecoApp = function () {
  return location.origin + location.pathname.replace(/index\.html$/, '');
};

/* a próxima saída de ida do dia, dentro da faixa, com lugar para o grupo */
B12.proximaSaida = function (iso, faixa, pax) {
  if (faixa === 'fora') return null;
  var lim = { dia: ['08:00','18:00'], tarde: ['18:00','20:00'], noite: ['20:00','23:59'] }[faixa] || ['00:00','23:59'];
  var agora = iso === B12.hoje()
    ? String(new Date().getHours()).padStart(2,'0') + ':' + String(new Date().getMinutes()).padStart(2,'0')
    : '00:00';
  var cands = B12.saidasDoDia(iso, 'ida').filter(function (sd) {
    var ocup = B12.DB.reservas.filter(function (x) { return x.saidaId === sd.id; })
      .reduce(function (t, x) { return t + (x.pax || 1); }, 0);
    return sd.hora >= lim[0] && sd.hora <= lim[1] && ocup + pax <= sd.vagas;
  });
  return cands.filter(function (sd) { return sd.hora >= agora; })[0] || cands[cands.length - 1] || null;
};

/* --------------------------------------- atendimento de balcão (chegou agora) */
/* A pessoa chega sem reserva. Um caminho só: cria a ficha, lança a venda e,
   se deixar carro, abre o pátio. É a tela mais usada da operação. */
B12.atenderBalcao = function (a) {
  var res = B12.salvarCliente({
    nome: a.nome, whats: a.whats, email: a.email, instagram: a.instagram, cpf: a.cpf,
    pousada: a.pousada, cidade: a.cidade, aceitaOfertas: a.aceitaOfertas, origem: 'balcao'
  });
  if (res.erro) return res;
  var cli = res.cliente;

  /* a chamada a B12.preco saiu junto com a rede da tabela: ninguém mais lia
     o resultado dela aqui. A tabela continua viva para consulta em Preços e
     para o app do turista. */
  /* 24/11/2026: "a pessoa vai preencher se é só estacionamento, ou só
     náutico, ou os dois". Antes disto o app EXIGIA travessia e recusava o
     atendimento de quem só deixava o carro — e essa pessoa existe todo dia
     na B12: deixa o carro e atravessa com outro. */
  var serv = a.servico === 'estacionamento' || a.servico === 'nautico' ? a.servico : 'ambos';
  var temNautico = serv !== 'estacionamento';
  var temPatio = serv !== 'nautico' && !!a.placa;
  if (serv === 'estacionamento' && !a.placa)
    return { erro: 'Só estacionamento sem placa não dá: escreva a placa do carro.' };

  /* 24/11/2026: a tabela saiu da tela do balcão, então saiu daqui também.
     Enquanto ela ficava de rede por baixo, a pessoa podia registrar sem
     digitar nada e o app gravava um preço que NINGUÉM TINHA VISTO na tela —
     a surpresa mais cara que um app de balcão pode dar. Agora, sem valor
     escrito, ele recusa e diz o que fazer. */
  var combinado = Number(a.valorManual) || 0;
  var travessia = !temNautico ? 0 : combinado;
  if (temNautico && travessia <= 0)
    return { erro: 'Falta o valor da travessia: combine com a pessoa e digite quanto foi.' };

  /* o consumo é outra venda: entra em Bar e loja, não em Travessias, senão o
     relatório diz que a lancha faturou o que foi a cerveja */
  var cons = a.consumo || { itens: [], total: 0 };
  var valor = travessia + cons.total;

  /* sem náutico não há venda de travessia: lançamento de R$ 0 em Travessias
     mentiria no relatório do mês */
  var lan = travessia > 0 ? B12.salvarLancamento({
    data: a.data || B12.hoje(), tipo: 'entrada', cat: 'Travessias', centro: 'Lancha',
    desc: (a.pagantes || a.pax || 1) + ' pagantes · ' + (a.pax || 1) + ' no veículo · ' + cli.nome,
    valor: travessia, pg: a.pg || 'pix', responsavel: a.responsavel || '',
    embarcacao: 'l01', clienteId: cli.id
  }) : { ok: false };
  if (cons.total > 0) {
    B12.salvarLancamento({
      data: a.data || B12.hoje(), tipo: 'entrada', cat: 'Bar e loja', centro: 'Receptivo B12',
      desc: cons.itens.map(function (i) { return i.qtd + 'x ' + i.nome; }).join(', ') + ' · ' + cli.nome,
      valor: cons.total, pg: a.pg || 'pix', responsavel: a.responsavel || '',
      clienteId: cli.id
    });
  }
  cli.viagens = (cli.viagens || 0) + 1;
  cli.gasto = (cli.gasto || 0) + valor;

  var veic = null;
  if (temPatio) {
    var e = B12.entradaPatio({ placa: a.placa, modelo: a.modelo, cor: a.cor,
      clienteId: cli.id, nome: cli.nome, whats: cli.whats,
      combinado: a.valorEstacionamento,
      diaria: a.diariaCarro,
      saidaPrevista: a.saidaPrevista || a.volta, vaga: a.vaga });
    if (!e.erro) veic = e.veiculo;
  }

  /* quem chega no balcão também ganha código: é ele que marca a volta depois */
  var faixa = a.faixa || B12.faixaHora(a.hora), t = faixa === 'fora' ? null : B12.DB.ajustes.tabela[faixa];
  var dia = a.data || B12.hoje();
  /* quem só deixou o carro não ocupa lugar na lancha */
  var saida = temNautico ? B12.proximaSaida(dia, faixa, a.pax || 1) : null;
  var r = B12.novaReserva({
    nome: cli.nome, zap: cli.whats, email: cli.email, pax: a.pax || 1, criancas: a.criancas || 0,
    ida: dia, volta: a.volta || a.saidaPrevista || '', destino: a.destino || 'Brasília',
    pousada: a.pousada || '', produto: a.produto === 'nautico' ? 'Serviço Náutico Premium' : 'Táxi Náutico',
    faixa: t ? t.de + ' às ' + t.ate : 'sob consulta',
    estacionamento: a.placa && (a.volta || a.saidaPrevista) ? B12.diarias(dia, a.volta || a.saidaPrevista) : 0,
    placa: a.placa || '', pg: a.pg || 'pix', total: valor, clienteId: cli.id, instagram: a.instagram,
    idades: a.idades || '', hora: a.hora || '', horaVolta: a.horaVolta || '',
    pagantes: a.pagantes || a.pax || 1, consumo: cons.itens, consumoTotal: cons.total,
    /* o que foi combinado trecho a trecho fica guardado: é o que a ficha
       mostra de volta quando ele abre para corrigir. */
    valorIda: Math.max(0, Number(a.valorIda) || 0),
    valorVolta: Math.max(0, Number(a.valorVolta) || 0),
    /* o que a pessoa usou fica gravado na reserva E na ficha dela: é a
       pergunta que ele faz quando alguém volta ("você já veio aqui?") */
    servico: serv,
    obs: a.obs || ''
  });
  r.origem = 'balcao';                         /* feita pela B12, não pelo celular do turista */
  r.lancamentoId = lan && lan.ok ? lan.lancamento.id : null;
  r.patioId = veic ? veic.id : null;
  if (saida) { r.saidaId = saida.id; r.situacao = 'confirmada'; r.confirmadaEm = new Date().toISOString();
    saida.ocupadas = (saida.ocupadas || 0) + (a.pax || 1); }
  B12.salvar();
  return { ok: true, cliente: cli, valor: valor, veiculo: veic, reserva: r, saida: saida };
};

/* ============================================ CORRIGIR UM ATENDIMENTO
   12/11/2026, pedido do Eugênio: "daí o Dhalsin precisa editar isso aí, às
   vezes". Até aqui o app não tinha ISSO EM LUGAR NENHUM — a ficha da reserva
   era só retrato, com botão "Fechar". Nome trocado, data de volta mudada,
   placa errada: não havia como arrumar.

   O cuidado que esta função existe para ter: UM atendimento de balcão mora em
   QUATRO lugares — a reserva, a ficha do cliente, o carro no pátio e o
   lançamento no caixa. Editar só a reserva deixaria os outros três mentindo:
   o pátio cobrando diária até a data velha, o caixa com o valor velho e a
   ficha da pessoa com o telefone velho. Então tudo anda junto, aqui, num
   lugar só.

   O que esta função NÃO faz, de propósito: criar ou tirar carro do pátio.
   Pôr um carro é entrada de pátio (tem vaga, hora e cobrança) e tirar é
   saída. Quem muda isso são as telas do Pátio, que sabem cobrar. Aqui só
   acompanha o que já existe. */
B12.editarReserva = function (id, d) {
  var r = B12.reservaPorId(id);
  if (!r) return { erro: 'Não achei essa reserva.' };
  if (r.apagado) return { erro: 'Essa reserva foi apagada.' };

  var nome = String(d.nome == null ? r.nome : d.nome).trim();
  if (!nome) return { erro: 'O nome não pode ficar vazio.' };

  var ida = d.ida || r.ida;
  var volta = d.volta == null ? r.volta : d.volta;
  if (volta && volta < ida) return { erro: 'A volta não pode ser antes da ida.' };

  var pax = Math.max(1, Number(d.pax == null ? r.pax : d.pax) || 1);
  var pagantes = Number(d.pagantes == null ? r.pagantes : d.pagantes);
  if (!(pagantes >= 0)) pagantes = pax;
  pagantes = Math.max(0, Math.min(pagantes, pax));

  var total = d.total == null || d.total === '' ? r.total : Number(d.total);
  if (!(total >= 0)) return { erro: 'O valor não pode ser negativo.' };

  var mudou = [];
  function põe(campo, valor, rotulo) {
    if (String(r[campo] == null ? '' : r[campo]) === String(valor == null ? '' : valor)) return;
    r[campo] = valor;
    if (rotulo) mudou.push(rotulo);
  }

  /* 1. a reserva */
  põe('nome', nome, 'nome');
  põe('pax', pax, 'pessoas');
  põe('pagantes', pagantes, 'pagantes');
  r.criancas = pax - pagantes;
  põe('ida', ida, 'ida');
  põe('hora', d.hora == null ? r.hora : d.hora, 'hora da ida');
  põe('volta', volta, 'volta');
  põe('horaVolta', d.horaVolta == null ? r.horaVolta : d.horaVolta, 'hora da volta');
  põe('placa', String(d.placa == null ? r.placa : d.placa).trim().toUpperCase(), 'placa');
  põe('zap', d.zap == null ? r.zap : d.zap, 'WhatsApp');
  põe('destino', d.destino || r.destino, 'destino');
  põe('pousada', d.pousada == null ? r.pousada : d.pousada, 'pousada');
  põe('pg', d.pg || r.pg, 'pagamento');
  põe('obs', d.obs == null ? r.obs : d.obs, 'observação');
  põe('total', total, 'valor');
  if (d.valorIda !== undefined) põe('valorIda', Math.max(0, Number(d.valorIda) || 0), 'valor da ida');
  if (d.valorVolta !== undefined) põe('valorVolta', Math.max(0, Number(d.valorVolta) || 0), 'valor da volta');

  /* 2. o carro no pátio: a data de volta é a saída prevista dele, e é por ela
        que a diária é contada. Sem isto, mudar a volta não muda a cobrança. */
  var carro = r.patioId && (B12.DB.patio || []).filter(function (v) { return v.id === r.patioId; })[0];
  if (carro && !carro.saidaReal) {
    if (r.placa) carro.placa = r.placa;
    carro.saidaPrevista = volta || '';
    carro.nome = nome;
    if (r.zap) carro.whats = r.zap;
    /* o preço combinado do carro se corrige aqui junto com o resto. Campo
       deixado vazio apaga o combinado e volta a contar pela diária. */
    if (d.valorEstacionamento !== undefined) {
      var novoC = Math.max(0, Number(d.valorEstacionamento) || 0);
      if ((Number(carro.combinado) || 0) !== novoC) {
        carro.combinado = novoC; mudou.push('estacionamento');
      }
    }
  }
  r.estacionamento = (carro && volta) ? B12.diariasBalcao(ida, r.hora, volta, r.horaVolta) : 0;

  /* 3. a ficha do cliente */
  var cli = r.clienteId && (B12.DB.clientes || []).filter(function (c) { return c.id === r.clienteId; })[0];
  if (cli) {
    cli.nome = nome;
    if (d.zap != null) cli.whats = r.zap;
    if (d.pousada != null) cli.pousada = r.pousada;
  }

  /* 4. o lançamento no caixa: se o valor combinado mudou, o dinheiro tem de
        mudar junto, senão o Financeiro conta o que ninguém pagou. */
  var lan = r.lancamentoId && (B12.DB.lancamentos || []).filter(function (l) { return l.id === r.lancamentoId; })[0];
  if (lan) {
    var travessia = Math.max(0, total - (r.consumoTotal || 0));
    if (lan.valor !== travessia) { lan.valor = travessia; if (mudou.indexOf('valor') < 0) mudou.push('valor'); }
    lan.data = ida;
    lan.pg = r.pg;
    lan.desc = pagantes + ' pagantes · ' + pax + ' no veículo · ' + nome;
  }

  r.editadaEm = new Date().toISOString();
  B12.salvar();
  return { ok: true, reserva: r, mudou: mudou };
};

/* ------------------------------------------------ investimento x operação */
B12.resumoInvestimento = function () {
  var L = B12.DB.lancamentos.filter(function (l) { return l.investimento; });
  var porAno = {};
  L.forEach(function (l) { var a = l.data.slice(0,4); porAno[a] = (porAno[a]||0) + l.valor; });
  return { total: L.reduce(function (s,l) { return s+l.valor; }, 0), itens: L, porAno: porAno };
};
/* o resumo do mês passa a excluir investimento do custo de operar */
B12.resumoMesOperacional = function (ym) {
  var r = B12.resumoMes(ym);
  var inv = B12.DB.lancamentos.filter(function (l) {
    return l.data.slice(0,7) === ym && l.investimento; })
    .reduce(function (s, l) { return s + l.valor; }, 0);
  r.investimento = inv;
  r.saidasOperacao = r.saidas - inv;
  r.lucroOperacional = r.entradas - r.saidasOperacao - r.taxa;
  return r;
};


/* ============================================================================
   GESTÃO — os números que mudam decisão
   ========================================================================== */

/* Ponto de equilíbrio: quantos passageiros por mês só para pagar o que é fixo. */
B12.pontoEquilibrio = function () {
  var fixos = B12.DB.contas.filter(function (c) { return c.fixa && c.tipo === 'pagar'; });
  var vistos = {}, mensal = 0;
  fixos.forEach(function (c) { if (vistos[c.desc]) return; vistos[c.desc] = 1; mensal += c.valor; });

  var ym = B12.mesAtual(), r = B12.resumoMes(ym);
  var pax = 0;
  B12.DB.lancamentos.forEach(function (l) {
    if (l.data.slice(0,7) !== ym) return;
    var m = /· (\d+) passageiros/.exec(l.desc || ''); if (m) pax += +m[1];
  });
  var receitaPax = r.porCat['Travessias'] || 0;
  var ticket = pax ? receitaPax / pax : B12.DB.ajustes.regular * 2;

  /* combustível come uma fatia de cada real que entra */
  var comb = r.porCat['Combustível'] || 0;
  var fatiaComb = r.entradas ? comb / r.entradas : 0.155;
  var taxaMedia = r.entradas ? r.taxa / r.entradas : 0.025;
  var margem = 1 - fatiaComb - taxaMedia;            /* o que sobra de cada real para os fixos */

  var receitaNec = margem > 0 ? mensal / margem : 0;
  return {
    fixosMensais: Math.round(mensal),
    ticketMedio: Math.round(ticket),
    fatiaCombustivel: fatiaComb,
    taxaMedia: taxaMedia,
    margemContribuicao: margem,
    receitaNecessaria: Math.round(receitaNec),
    passageirosNecessarios: ticket > 0 ? Math.ceil(receitaNec / ticket) : 0,
    receitaAtual: r.entradas,
    passageirosAtuais: pax,
    coberto: r.entradas >= receitaNec
  };
};

/* Margem por serviço: receita menos o que aquele serviço custa. */
B12.margemPorServico = function (ym) {
  ym = ym || B12.mesAtual();
  var r = B12.resumoMes(ym);
  var comb = r.porCat['Combustível'] || 0;
  var manut = r.porCat['Manutenção'] || 0;
  var custoBarco = comb + manut;                     /* só travessia e passeio consomem barco */
  var trav = r.porCat['Travessias'] || 0;
  var pass = r.porCat['Passeios'] || 0;
  var est  = r.porCat['Estacionamento'] || 0;
  var com  = r.porCat['Comissões de hospedagem'] || 0;
  var base = trav + pass || 1;
  return [
    { nome:'Travessias',   receita:trav, custo: Math.round(custoBarco * trav/base) },
    { nome:'Passeios',     receita:pass, custo: Math.round(custoBarco * pass/base) },
    { nome:'Estacionamento', receita:est, custo: 0 },
    { nome:'Comissões',    receita:com,  custo: 0 }
  ].filter(function (x) { return x.receita > 0; })
   .map(function (x) { x.lucro = x.receita - x.custo;
     x.margem = x.receita ? x.lucro / x.receita : 0; return x; })
   .sort(function (a,b) { return b.lucro - a.lucro; });
};

/* Custo de combustível por passageiro, do histórico real e do mês. */
B12.custoPorPassageiro = function () {
  var H = B12.HIST_RESUMO, C = B12.COMB_TOTAL;
  var ym = B12.mesAtual(), r = B12.resumoMes(ym), pax = 0;
  B12.DB.lancamentos.forEach(function (l) {
    if (l.data.slice(0,7) !== ym) return;
    var m = /· (\d+) passageiros/.exec(l.desc || ''); if (m) pax += +m[1];
  });
  return {
    historico: C.litros ? C.valor / H.passageiros : 0,
    mes: pax ? (r.porCat['Combustível'] || 0) / pax : 0,
    paxMes: pax
  };
};

/* Acumulado do ano contra o mesmo período do ano anterior, pelo histórico real. */
B12.acumuladoAno = function (ano) {
  function ate(a, mesLim) {
    var t = 0, n = 0;
    B12.HIST_VENDAS.forEach(function (m) {
      if (+m[0].slice(0,4) === a && +m[0].slice(5,7) <= mesLim) { t += m[3] + m[4]; n++; }
    });
    return { total: t, meses: n };
  }
  var serie = [];
  for (var m = 1; m <= 12; m++) serie.push({ mes: m, atual: ate(ano, m), anterior: ate(ano-1, m) });
  return serie;
};

/* Dia da semana que mais rende, pelo movimento lançado. */
B12.porDiaDaSemana = function () {
  var d = [0,0,0,0,0,0,0], n = [0,0,0,0,0,0,0];
  B12.DB.lancamentos.forEach(function (l) {
    if (l.tipo !== 'entrada') return;
    var dw = new Date(l.data + 'T12:00').getDay();
    d[dw] += l.valor; n[dw]++;
  });
  var nomes = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
  return d.map(function (v, i) { return { dia: nomes[i], total: Math.round(v), lanc: n[i] }; });
};

/* ======================================================= sair e voltar inteiro
   Regra Ti Artes: os dados do dono saem do app em formato aberto a qualquer
   hora, e voltam de um arquivo se o aparelho quebrar. Só aqui se toca no banco. */
B12.exportarDados = function () {
  var d = JSON.parse(JSON.stringify(B12.DB));
  if (d.ajustes) delete d.ajustes.pins;         /* a cópia nunca leva senha */
  return { app: 'estacao-b12', formato: 1, geradoEm: new Date().toISOString(),
           aparelho: navigator.userAgent.slice(0, 80), dados: d };
};
B12.contagens = function (d) {
  d = d || B12.DB;
  return { clientes:(d.clientes||[]).length, lancamentos:(d.lancamentos||[]).length,
           reservas:(d.reservas||[]).length, patio:(d.patio||[]).length,
           manutencoes:(d.manutencoes||[]).length, contas:(d.contas||[]).length };
};
/* recebe o objeto de uma cópia (.json) e troca o banco por ele, guardando o atual antes */
B12.restaurar = function (copia) {
  var d = copia && copia.dados ? copia.dados : copia;
  if (!d || typeof d !== 'object' || !Array.isArray(d.lancamentos) || !Array.isArray(d.clientes))
    return { erro: 'Esse arquivo não é uma cópia do app da B12.' };
  B12.cofreGuardar('mao');                        /* dá para voltar atrás do voltar atrás */
  /* cópia antiga (de antes de 05/10 ou 13/10) não tem marinheiros nem agenda.
     "Não tinha a lista" NÃO quer dizer "apague todos": fica o que já existe,
     senão a sincronia mandaria apagar no banco os marinheiros e tarefas. */
  ['marinheiros', 'tarefas'].forEach(function (k) {
    if (!Array.isArray(d[k]) && Array.isArray(B12.DB[k])) d[k] = B12.DB[k];
  });
  B12.DB = d;
  if (!B12.DB.ajustes) B12.DB.ajustes = vazio().ajustes;
  /* a senha é deste aparelho, nunca da cópia: o PIN não mora mais no banco, e
     uma cópia feita antes de 12/11/2026 que ainda traga o campo é limpa aqui */
  delete B12.DB.ajustes.pins;
  ['clientes','patio','manutencoes','lancamentos','contas','saidas','reservas'].forEach(function (k) {
    if (!Array.isArray(B12.DB[k])) B12.DB[k] = [];
  });
  B12.DB.semeado = true;
  try { localStorage.setItem(CHAVE, JSON.stringify(B12.DB)); }
  catch (e) { return { erro: 'Não coube no aparelho.' }; }
  return { ok: true, contagens: B12.contagens() };
};
B12.cofreVoltar = function (i) {
  var c = cofreLer().copias[i];
  if (!c) return { erro: 'Essa cópia não existe mais.' };
  return B12.restaurar(c.dados);
};


/* ================================================= preços: o dono manda
   Tudo que o cliente vê de valor sai daqui, nunca de número fixo no código. */
B12.passeios = function (todos) {
  var A = B12.DB.ajustes, sob = A.passeios || {};
  var base = B12.PASSEIOS.map(function (p) {
    var o = sob[p.id] || {}, c = {};
    Object.keys(p).forEach(function (k) { c[k] = p[k]; });
    if (o.nome) c.nome = o.nome;
    if (o.dur) c.dur = o.dur;
    if (o.preco) c.preco = o.preco;
    if (o.precoCrianca != null) c.precoCrianca = o.precoCrianca;
    if (o.saida) c.saida = o.saida;
    c.ativo = o.ativo !== false;
    return c;
  });
  var extras = (A.passeiosExtras || []).map(function (p) {
    return { id: p.id, nome: p.nome, dur: p.dur, preco: p.preco, precoCrianca: p.precoCrianca,
      foto: p.foto || 'fotos/travessia.jpg', cor: '#12608E', resumo: p.resumo || '', texto: p.texto || p.resumo || '',
      saida: p.saida || 'Combinar com a B12', inclui: p.inclui || [], leve: [], roteiro: [], saber: [],
      ativo: p.ativo !== false, extra: true };
  });
  var lista = base.concat(extras);
  return todos ? lista : lista.filter(function (p) { return p.ativo; });
};
B12.acharPasseio = function (id) {
  return B12.passeios(true).filter(function (p) { return p.id === id; })[0] || null;
};
function reais(v) { return Math.round((Number(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')) || 0) * 100) / 100; }
function horaOk(s) { return /^\d{2}h\d{2}$/.test(String(s || '').trim()); }

B12.salvarPrecosTravessia = function (d) {
  var A = B12.DB.ajustes;
  var regular = reais(d.regular);
  if (regular <= 0) return { erro: 'Informe o valor da travessia regular por pessoa.' };
  var tab = {};
  var faltou = null;
  ['dia','tarde','noite'].forEach(function (k) {
    var de = String(d[k + 'De'] || '').trim(), ate = String(d[k + 'Ate'] || '').trim();
    var fixo = reais(d[k + 'Fixo']), pessoa = reais(d[k + 'Pessoa']);
    if (!horaOk(de) || !horaOk(ate)) faltou = faltou || 'Horário da faixa "' + k + '" no formato 08h30.';
    if (fixo <= 0 || pessoa <= 0) faltou = faltou || 'Valor fixo e valor por pessoa da faixa "' + k + '" precisam ser maiores que zero.';
    tab[k] = { de: de, ate: ate, fixo: fixo, pessoa: pessoa };
  });
  if (faltou) return { erro: faltou };
  var desc = Number(String(d.descDinheiro || '0').replace(',', '.')) || 0;
  if (desc < 0 || desc > 50) return { erro: 'O desconto no dinheiro vai de 0 a 50%.' };
  var idade = Math.max(0, Math.min(17, Number(d.idadeCortesia) || 0));
  A.regular = regular; A.tabela = tab; A.descDinheiro = Math.round(desc) / 100; A.idadeCortesia = idade;
  A.precosConferidos = true;
  B12.salvar();
  return { ok: true };
};
B12.salvarPasseio = function (d) {
  var A = B12.DB.ajustes;
  var nome = String(d.nome || '').trim(), preco = reais(d.preco);
  var pc = String(d.precoCrianca || '').trim() === '' ? null : reais(d.precoCrianca);
  if (!nome) return { erro: 'Dê um nome ao passeio.' };
  if (preco <= 0) return { erro: 'Informe o preço por pessoa.' };
  var dur = String(d.dur || '').trim() || '4h';
  var base = B12.PASSEIOS.filter(function (p) { return p.id === d.id; })[0];
  if (base) {
    A.passeios[d.id] = { nome: nome, dur: dur, preco: preco, precoCrianca: pc, saida: String(d.saida || '').trim(),
                         ativo: d.ativo !== false && d.ativo !== 'false' };
  } else {
    var ja = A.passeiosExtras.filter(function (p) { return p.id === d.id; })[0];
    var reg = ja || { id: 'px' + Date.now().toString(36), criadoEm: new Date().toISOString() };
    reg.nome = nome; reg.dur = dur; reg.preco = preco; reg.precoCrianca = pc;
    reg.resumo = String(d.resumo || '').trim(); reg.texto = String(d.texto || '').trim();
    reg.saida = String(d.saida || '').trim(); reg.ativo = d.ativo !== false && d.ativo !== 'false';
    if (!ja) A.passeiosExtras.push(reg);
  }
  B12.salvar();
  return { ok: true };
};
B12.alternarPasseio = function (id) {
  var A = B12.DB.ajustes, p = B12.acharPasseio(id);
  if (!p) return { erro: 'Passeio não encontrado.' };
  if (p.extra) { A.passeiosExtras.forEach(function (x) { if (x.id === id) x.ativo = !p.ativo; }); }
  else { A.passeios[id] = A.passeios[id] || {}; A.passeios[id].ativo = !p.ativo; }
  B12.salvar();
  return { ok: true, ativo: !p.ativo };
};
B12.apagarPasseio = function (id) {
  var A = B12.DB.ajustes;
  A.passeiosExtras = A.passeiosExtras.filter(function (x) { return x.id !== id; });
  B12.salvar();
  return { ok: true };
};
B12.salvarTaxas = function (d) {
  var t = {};
  var ruim = null;
  ['credito','debito','pix','dinheiro'].forEach(function (k) {
    var v = Number(String(d[k] == null ? '0' : d[k]).replace(',', '.'));
    if (isNaN(v) || v < 0 || v > 20) ruim = ruim || 'A taxa de "' + k + '" vai de 0 a 20%.';
    t[k] = Math.round(v * 100) / 10000;
  });
  if (ruim) return { erro: ruim };
  B12.DB.ajustes.taxas = t;
  B12.salvar();
  return { ok: true };
};
/* --------------------------------------------- as mensagens dele
   Os modelos de fábrica ficam no mensagens.js e não se apagam. Estas são as
   que ele escreve, e podem usar as marcas {nome}, {codigo}, {data} e {hora}. */
/* "3, 7, 11" -> quantas crianças não pagam pela idade de cortesia */
B12.contarCortesia = function (texto) {
  var lim = Number(B12.DB.ajustes.idadeCortesia) || 0;
  return String(texto || '').split(/[^0-9]+/).filter(function (x) { return x !== ''; })
    .map(Number).filter(function (i) { return i <= lim; }).length;
};
B12.idadesLista = function (texto) {
  return String(texto || '').split(/[^0-9]+/).filter(function (x) { return x !== ''; }).map(Number);
};

B12.minhasMensagens = function () { return (B12.DB.ajustes.mensagens || []).slice(); };
B12.salvarMinhaMensagem = function (m) {
  var nome = String(m.nome || '').trim(), texto = String(m.texto || '').trim();
  if (!nome) return { erro: 'Dê um nome à mensagem, para achar depois.' };
  if (!texto) return { erro: 'Escreva o texto da mensagem.' };
  var lista = B12.DB.ajustes.mensagens;
  var ja = m.id && lista.filter(function (x) { return x.id === m.id; })[0];
  var reg = ja || { id: 'm' + Date.now().toString(36), criadaEm: new Date().toISOString() };
  reg.nome = nome; reg.texto = texto;
  reg.quando = String(m.quando || '').trim() || 'quando você quiser';
  if (!ja) lista.unshift(reg);
  B12.salvar();
  return { ok: true, mensagem: reg };
};
B12.apagarMinhaMensagem = function (id) {
  B12.DB.ajustes.mensagens = (B12.DB.ajustes.mensagens || []).filter(function (x) { return x.id !== id; });
  B12.salvar();
  return { ok: true };
};
/* troca as marcas pelo que a pessoa tem */
B12.preencherMensagem = function (texto, d) {
  d = d || {};
  var t = String(texto)
    .replace(/\{nome\}/gi, (d.nome || '').split(' ')[0] || 'tudo bem')
    .replace(/\{codigo\}/gi, d.cod || '')
    .replace(/\{data\}/gi, d.data ? B12.dataBR(d.data) : B12.dataBR(B12.hoje()))
    .replace(/\{hora\}/gi, d.hora || '')
    .replace(/\{empresa\}/gi, B12.EMPRESA.nome);

  /* 24/11/2026. Medido na ficha do Carlos Menezes: a reserva dele não tinha
     hora de volta, e a mensagem pronta para mandar dizia

         "seu retorno é amanhã, 24/11/2026, às ."

     Marca vazia não pode deixar a frase quebrada: isso sai no WhatsApp de um
     cliente de verdade. Aqui a costura é desfeita — o conector órfão some, o
     negrito vazio some, e a pontuação se junta de novo. */
  return t
    .replace(/\*\s*\*/g, '')                                  /* *{codigo}* vazio */
    .replace(/[ \t]+(às|as|ás)[ \t]*(?=[.,;:!?)\]]|\n|$)/gi, '')  /* "às" sem hora */
    .replace(/[ \t]*,[ \t]*(?=[.,;:!?]|\n|$)/g, '')             /* vírgula no vazio */
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+(?=[.,;:!?])/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
};

/* ================================================ O RECADO DA VOLTA
   24/11/2026. Ele mandou o texto que a B12 já usa hoje, à mão, no WhatsApp,
   e perguntou: "onde o Dhalsin faz isso? Na tela HOJE?".

   Faz sentido ser lá: é o recado que sai 24 h antes do retorno, para quem
   está na Ilha. O texto é padrão, e os HORÁRIOS SÃO EDITÁVEIS — eles não
   ficam escritos aqui. Saem da grade de volta que ele monta na véspera, em
   Horário de travessia → Volta, olhando quem está lá e como está o mar.
   Mudou a grade, mudou o recado: um lugar só para mexer. */
B12.recadoDeVolta = function (iso) {
  var dia = iso || B12.diaMais(B12.hoje(), 1);
  var horas = B12.saidasDoDia(dia, 'volta').map(function (s) { return s.hora; })
    .filter(Boolean).sort();
  var a = B12.DB.ajustes || {};
  var trapiche = String(a.trapiche || 'trapiche principal').trim();
  var antes = Number(a.minutosAntes) || 10;
  var bagagem = Number(a.minutosBagagem) || 30;
  /* "Amanhã" só quando for amanhã mesmo: ele manda o mesmo recado para quem
     volta HOJE, e o app não pode escrever um dia errado no WhatsApp de um
     cliente (24/11/2026). */
  var hoje = B12.hoje();
  var palavra = dia === hoje ? 'Hoje' : dia === B12.diaMais(hoje, 1) ? 'Amanhã'
              : 'Dia ' + B12.dataBR(dia);
  var corpo = [
    palavra + ' nossos horários de retorno saindo do ' + trapiche + ' serão:',
    '',
    horas.length
      ? horas.map(function (h) { return '🛥️ ' + h; }).join('\n')
      : '(os horários de amanhã ainda não foram montados)',
    '',
    '⚠️ Vale lembrar que, para garantir o horário que vocês têm interesse, é importante ' +
    'marcar com antecedência, pois a lancha tem limite de passageiros.',
    '',
    '🚨 Se precisarem de transporte de bagagem 🧳, agendem com antecedência na recepção, ' +
    'para o transporte sair ' + bagagem + ' minutos antes do horário de saída da lancha 🛥️.',
    '',
    '🚨 Por gentileza, cheguem com ' + antes + ' minutos de antecedência na embarcação, para que ' +
    'o marinheiro possa organizar as bagagens e sairmos no horário combinado, respeitando ' +
    'os demais passageiros do mesmo horário!',
    '',
    'Muito obrigado 🙏🏽🛟⚓️'
  ].join('\n');
  return { dia: dia, horas: horas, texto: corpo, semGrade: !horas.length };
};

/* quem está na Ilha e volta AMANHÃ: é a lista que o recado alcança.
   Vem com o contato e a ficha, porque o recado é por pessoa, não por lote. */
B12.voltamAmanha = function (iso) {
  var dia = iso || B12.diaMais(B12.hoje(), 1);
  var hoje = B12.hoje();
  return B12.DB.reservas.filter(function (r) {
    return r.situacao === 'confirmada' && !r.apagado && r.volta === dia && r.ida <= dia;
  }).map(function (r) {
    var c = r.clienteId ? B12.DB.clientes.filter(function (x) { return x.id === r.clienteId; })[0] : null;
    return { id: r.id, cod: r.cod, nome: r.nome, pax: r.pax || 1,
             clienteId: r.clienteId || '', whats: (r.zap || (c && c.whats) || '').replace(/\D/g, ''),
             horaVolta: r.horaVolta || '', placa: r.placa || '',
             avisadoEm: r.avisoVoltaEm || '' };
  }).sort(function (a, b) { return a.nome < b.nome ? -1 : 1; });
};

/* marca que esta pessoa já recebeu o recado da volta, para ele não mandar
   duas vezes para a mesma e não esquecer ninguém */
B12.marcarAvisoVolta = function (reservaId) {
  var r = B12.reservaPorId(reservaId);
  if (!r) return { erro: 'Não achei essa reserva.' };
  r.avisoVoltaEm = new Date().toISOString();
  B12.salvar();
  return { ok: true };
};

B12.mostraPrecos = function () { return !!B12.DB.ajustes.mostrarPrecos; };
B12.trocarMostraPrecos = function (lig) {
  B12.DB.ajustes.mostrarPrecos = !!lig; B12.salvar();
  return { ok: true, mostrando: !!lig };
};

B12.salvarDiaria = function (v, especial) {
  var d = reais(v), e = reais(especial);
  if (d <= 0) return { erro: 'Informe o valor da diária.' };
  if (especial !== undefined && e < 0) return { erro: 'A tarifa combinada não pode ser negativa.' };
  B12.DB.ajustes.diaria = d;
  if (especial !== undefined) B12.DB.ajustes.diariaEspecial = e || 0;
  B12.salvar();
  return { ok: true };
};
/* a primeira data que o turista pode escolher, pela política da casa */
B12.primeiraData = function () {
  var h = Math.max(0, Number(B12.DB.ajustes.antecedenciaHoras) || 0);
  return B12.diaMais(B12.hoje(), h >= 24 ? Math.ceil(h / 24) : 0);
};


/* ======================================================= receber, na saída
   Junta o que a pessoa deve — travessia e estacionamento — e só aí lança no
   caixa. É a política da casa: ninguém paga antes de viajar. */
B12.contaDaReserva = function (id) {
  var r = B12.DB.reservas.filter(function (x) { return x.id === id; })[0];
  if (!r) return null;
  var hoje = B12.hoje();
  var carro = r.placa ? B12.DB.patio.filter(function (p) {
    return p.placa === r.placa && !p.pago; })[0] : null;
  var patio = carro ? B12.valorPatio(carro, carro.saidaReal || hoje) : null;
  var travessia = r.pago ? 0 : (r.aReceber || r.total || 0);
  var estac = patio ? patio.resta : 0;
  return { reserva: r, carro: carro, travessia: travessia, estacionamento: estac,
           diarias: patio ? patio.dias : 0, total: Math.round((travessia + estac) * 100) / 100,
           jaPago: r.pago };
};
B12.receber = function (id, pg) {
  var c = B12.contaDaReserva(id);
  if (!c) return { erro: 'Não achei essa reserva.' };
  if (c.reserva.pago && !c.estacionamento) return { erro: 'Esta conta já foi recebida.' };
  if (c.total <= 0) return { erro: 'Não há valor a receber. Informe o valor na reserva antes.' };
  var r = c.reserva;
  pg = pg || 'pix';

  if (c.travessia > 0) {
    var l = B12.salvarLancamento({
      data: B12.hoje(), tipo: 'entrada', cat: 'Travessias', centro: 'Lancha',
      desc: (r.pax || 1) + ' passageiro(s) · ' + r.nome + ' · ' + r.cod,
      valor: c.travessia, pg: pg, clienteId: r.clienteId || null
    });
    if (l.ok) r.lancamentoId = l.lancamento.id;
    var cli = r.clienteId && B12.DB.clientes.filter(function (x) { return x.id === r.clienteId; })[0];
    if (cli) { cli.viagens = (cli.viagens || 0) + 1; cli.gasto = (cli.gasto || 0) + c.travessia; }
  }
  if (c.carro && c.estacionamento > 0) B12.saidaPatio(c.carro.id, pg);

  r.pago = true; r.pagoEm = new Date().toISOString(); r.pgUsado = pg;
  r.situacao = 'concluída';
  B12.salvar();
  return { ok: true, recebido: c.total, travessia: c.travessia, estacionamento: c.estacionamento };
};
/* o que está aberto: quem viajou e ainda não pagou */
B12.contasAbertas = function () {
  return B12.DB.reservas.filter(function (r) {
    return r.situacao === 'confirmada' && !r.pago && (r.aReceber || r.total); })
    .map(function (r) {
      var c = B12.contaDaReserva(r.id);
      return { id: r.id, cod: r.cod, nome: r.nome, zap: r.zap, ida: r.ida, volta: r.volta,
               pax: r.pax, placa: r.placa || '', travessia: c.travessia,
               estacionamento: c.estacionamento, total: c.total }; });
};

/* ------------------------------------------------- quem reservou e ainda não chegou
   O cadastro e a reserva feitos no celular do turista caem aqui. Antes, quando a
   pessoa chegava na estação, o atendente tinha de caçá-la na lupa; agora ela já
   está na fila do balcão e atender é um toque. */
B12.esperados = function (iso) {
  var dia = iso || B12.hoje();
  return B12.DB.reservas.filter(function (r) {
    return r.ida === dia && r.origem !== 'balcao' &&
           r.situacao !== 'cancelada' && !r.chegouEm;
  }).sort(function (a, b) { return (a.hora || '99:99') < (b.hora || '99:99') ? -1 : 1; });
};

/* "Chegou": carimba a hora e, se houver lugar na próxima saída, embarca. */
B12.marcarChegada = function (id) {
  var r = B12.DB.reservas.filter(function (x) { return x.id === id; })[0];
  if (!r) return { erro: 'Reserva não encontrada.' };
  if (r.chegouEm) return { erro: 'Esta pessoa já foi marcada como chegada.' };
  r.chegouEm = new Date().toISOString();
  if (r.situacao === 'pedida') { r.situacao = 'confirmada'; r.confirmadaEm = r.chegouEm; }
  if (!r.saidaId) {
    var faixa = B12.faixaHora(r.hora || '') || 'dia';
    var saida = B12.proximaSaida(r.ida, faixa, r.pax || 1);
    if (saida) { r.saidaId = saida.id; saida.ocupadas = (saida.ocupadas || 0) + (r.pax || 1); }
  }
  B12.salvar();
  return { ok: true, reserva: r };
};

/* ------------------------------------------------- sair do modo demonstração
   O caminho sem volta: tira tudo que é de mentira e desliga o semeador. A
   partir daqui todo número na tela é dinheiro de verdade. */
B12.sairDaDemo = function () {
  var D = B12.DB;
  var tirados = 0;
  ['reservas','lancamentos','contas','saidas','patio','manutencoes','clientes'].forEach(function (k) {
    var antes = (D[k] || []).length;
    D[k] = (D[k] || []).filter(function (x) { return !B12.ehDemo(x); });
    tirados += antes - D[k].length;
  });
  D.ajustes.demo = false;
  D.ajustes.demoSaiuEm = new Date().toISOString();
  D.semeado = true;          /* não semeia de novo */
  D.demoDia = null;
  B12.salvar();
  return { ok: true, tirados: tirados };
};
B12.emDemo = function () { return B12.DB && B12.DB.ajustes && B12.DB.ajustes.demo !== false; };

/* ====================================== COMEÇAR DO ZERO (16/11/2026)
   O que faltava para entregar o app a um cliente.

   "Começar a usar valendo" tira só o que é DEMONSTRAÇÃO. Mas no teste de um
   app a gente cria movimento de verdade — reserva com nome inventado, carro,
   lançamento, grade de horário. Isso não é demo, é registro real de mentira,
   e ficava para sempre. Medido hoje: 165 saídas e 4 reservas de teste tinham
   subido para a nuvem da B12, com o e-mail do Eugênio nas quatro.

   Isto aqui zera o MOVIMENTO e preserva a CONFIGURAÇÃO: preços, grade, regras
   do pátio, dados da empresa e textos continuam. É o app pronto para o
   primeiro dia de quem vai usar.

   E limpa a memória da sincronia junto. Sem isso o aparelho continuaria
   achando que já mandou tudo, e qualquer mexida ressuscitaria o lixo na nuvem
   do cliente. */
B12.movimento = ['reservas', 'lancamentos', 'contas', 'saidas', 'patio',
                 'manutencoes', 'clientes', 'tarefas', 'mensagens'];

B12.comecarDoZero = function () {
  var D = B12.DB;
  var conta = {};
  B12.movimento.forEach(function (k) {
    conta[k] = (D[k] || []).length;
    D[k] = [];
  });
  /* marinheiros volta para a lista de fábrica: é cadastro, não movimento,
     mas quem recebe o app quer o dele, não o que sobrou do teste */
  conta.marinheiros = (D.marinheiros || []).length;
  D.marinheiros = (B12.MARINHEIROS || []).slice();

  /* a empresa passa a valer: nada de número inventado no primeiro dia */
  D.ajustes.demo = false;
  D.ajustes.demoSaiuEm = new Date().toISOString();
  D.semeado = true;
  D.demoDia = null;

  /* o cofre local guarda cópias do que acabou de ser apagado: zera também,
     senão "Voltar para esta" traz o lixo de volta */
  try { localStorage.removeItem('b12_cofre'); } catch (e) {}

  /* ===================== A MEMÓRIA DA SINCRONIA FICA (conserto de 16/11)
     A primeira versão disto, publicada hoje de manhã, apagava `b12_sombra`
     junto. Foi erro meu, e caro: a SOMBRA é exatamente o que o app compara
     para descobrir o que SUMIU. Com ela zerada, esvaziar o aparelho não
     apagava nada na nuvem — e, pior, na primeira leitura o aparelho baixava
     tudo de volta. Medido na B12: o laptop foi zerado e a nuvem continuou
     com 317 saídas, 7 reservas e 2 clientes.

     Deixando a sombra intacta, o `enfileirar` faz sozinho o que já sabe
     fazer: vê 317 registros na sombra e nenhum na tela, e sobe 317 marcas de
     apagado. A limpeza viaja para a nuvem e para os outros aparelhos pelo
     caminho normal do app, sem nada de especial.

     As marcas de leitura (`b12_marca`, `b12_emdia`, `b12_casa`) também ficam:
     zerá-las forçaria uma releitura completa e traria de volta o que está
     prestes a ser apagado. */

  B12.salvar();
  /* e empurra agora, para a nuvem não ficar com o lixo esperando */
  if (B12.sincAgendar) B12.sincAgendar();
  var total = Object.keys(conta).reduce(function (t, k) { return t + conta[k]; }, 0);
  return { ok: true, tirados: total, porColecao: conta };
};

/* ====================================================================
   VISÃO GERAL — o negócio inteiro num período
   12/11/2026. Até aqui o app respondia bem "como está hoje" e "como
   fechou o mês". O que faltava era a pergunta do dono: QUAL DIA ENCHE,
   QUAL HORÁRIO ENCHE, DE ONDE VEM A GENTE, quanto é travessia e quanto
   é pátio.

   Três regras que valem para tudo aqui dentro:
   - DINHEIRO sai dos lançamentos, nunca da reserva. A reserva registra o
     combinado; o lançamento registra o que entrou. São coisas diferentes
     e misturar as duas é como o relatório de uma empresa vira ficção.
   - CONTAGEM DE GENTE sai das reservas e das saídas, que é onde ela mora.
   - Período sem movimento devolve zero com `vazio: true`, não devolve
     NaN nem esconde a linha. Zero é uma resposta; gráfico quebrado não.
   ==================================================================== */
B12.DIAS_SEMANA = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];

/* dia da semana SEM passar por UTC: 'YYYY-MM-DD' lido como data local.
   new Date('2026-11-12').getDay() usa UTC e no Brasil pode voltar um dia. */
B12.diaDaSemana = function (iso) {
  var p = String(iso).split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]).getDay();
};
B12.diasEntre = function (de, ate) {
  var a = new Date(de + 'T12:00:00'), b = new Date(ate + 'T12:00:00');
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
};
function dentro(d, de, ate) { return !!d && d >= de && d <= ate; }
function maiores(obj, n) {
  return Object.keys(obj).map(function (k) { return { nome: k, v: obj[k] }; })
    .sort(function (a, b) { return b.v - a.v; }).slice(0, n || 6);
}

B12.visaoGeral = function (de, ate) {
  var D = B12.DB;
  var R = (D.reservas || []).filter(function (r) { return dentro(r.ida, de, ate); });
  var S = (D.saidas || []).filter(function (s) { return dentro(s.data, de, ate); });
  var P = (D.patio || []).filter(function (p) { return dentro(p.entrada, de, ate); });
  var L = (D.lancamentos || []).filter(function (l) { return dentro(l.data, de, ate); });

  var v = {
    de: de, ate: ate, dias: B12.diasEntre(de, ate),
    pessoas: 0, criancas: 0, reservas: R.length,
    travessias: 0, lugares: 0, ocupados: 0, ocupacao: 0,
    entradas: 0, saidasDinheiro: 0, porCat: {}, porPg: {},
    carros: 0, diarias: 0,
    porDia: {}, porDiaSemana: [], porHorario: {}, porDestino: {},
    cidades: {}, pousadas: {}, porCliente: {},
    vazio: false
  };

  R.forEach(function (r) {
    var pax = +r.pax || 0;
    v.pessoas += pax;
    v.criancas += +r.criancas || 0;
    v.porDia[r.ida] = (v.porDia[r.ida] || 0) + pax;
    if (r.destino) v.porDestino[r.destino] = (v.porDestino[r.destino] || 0) + pax;
    if (r.pousada) v.pousadas[r.pousada] = (v.pousadas[r.pousada] || 0) + pax;
    var c = r.clienteId && (D.clientes || []).filter(function (x) { return x.id === r.clienteId; })[0];
    if (c && c.cidade) v.cidades[c.cidade] = (v.cidades[c.cidade] || 0) + pax;
    var quem = r.nome || (c && c.nome);
    if (quem) v.porCliente[quem] = (v.porCliente[quem] || 0) + pax;
  });

  S.forEach(function (s) {
    var oc = +s.ocupadas || 0;
    if (oc > 0) v.travessias++;
    v.lugares += +s.vagas || 0;
    v.ocupados += oc;
    if (s.hora) {
      var h = String(s.hora).slice(0, 2) + 'h';
      if (!v.porHorario[h]) v.porHorario[h] = { pessoas: 0, lugares: 0, saidas: 0 };
      v.porHorario[h].pessoas += oc;
      v.porHorario[h].lugares += +s.vagas || 0;
      v.porHorario[h].saidas++;
    }
  });
  v.ocupacao = v.lugares ? v.ocupados / v.lugares : 0;

  P.forEach(function (p) {
    v.carros++;
    var fim = p.saidaReal || p.saidaPrevista;
    if (fim && fim >= p.entrada) v.diarias += B12.diasEntre(p.entrada, fim);
  });

  L.forEach(function (l) {
    if (l.tipo === 'entrada') {
      v.entradas += l.valor;
      v.porPg[l.pg] = (v.porPg[l.pg] || 0) + l.valor;
    } else { v.saidasDinheiro += l.valor; }
    if (l.cat) v.porCat[l.cat] = (v.porCat[l.cat] || 0) + l.valor;
  });

  /* os sete dias da semana, sempre os sete — domingo vazio é informação */
  var soma = [0,0,0,0,0,0,0], quantos = [0,0,0,0,0,0,0];
  Object.keys(v.porDia).forEach(function (d) {
    var s = B12.diaDaSemana(d);
    soma[s] += v.porDia[d]; quantos[s]++;
  });
  v.porDiaSemana = B12.DIAS_SEMANA.map(function (nome, i) {
    return { nome: nome, curto: nome.slice(0,3), total: soma[i],
             media: quantos[i] ? soma[i] / quantos[i] : 0, dias: quantos[i] };
  });

  v.porPessoa = v.pessoas ? v.entradas / v.pessoas : 0;
  v.porDiaMedia = v.pessoas / v.dias;
  v.melhorDiaSemana = v.porDiaSemana.slice().sort(function (a,b) { return b.media - a.media; })[0];
  v.topCidades = maiores(v.cidades);
  v.topPousadas = maiores(v.pousadas);
  v.topClientes = maiores(v.porCliente, 8);
  v.vazio = !v.pessoas && !v.entradas && !v.carros;
  return v;
};

/* a série mês a mês, para o gráfico de barras do ano */
B12.visaoPorMes = function (quantos) {
  var fim = B12.mesAtual(), fora = [];
  for (var i = (quantos || 12) - 1; i >= 0; i--) {
    var y = +fim.slice(0,4), m = +fim.slice(5,7) - i;
    var d = new Date(y, m - 1, 1);
    var ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    var ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    var v = B12.visaoGeral(ym + '-01', ym + '-' + ult);
    fora.push({ ym: ym, mes: B12.MESNOME[d.getMonth()].slice(0,3), ano: d.getFullYear(),
                pessoas: v.pessoas, entradas: v.entradas, saidas: v.saidasDinheiro,
                carros: v.carros, ocupacao: v.ocupacao });
  }
  return fora;
};

/* atalhos de período que o painel oferece */
B12.periodo = function (qual) {
  var h = B12.hoje();
  if (qual === 'semana') return { de: B12.diaMais(h, -6), ate: h, nome: 'Últimos 7 dias' };
  if (qual === 'mes')    return { de: B12.mesAtual() + '-01', ate: h, nome: 'Este mês' };
  if (qual === 'mes30')  return { de: B12.diaMais(h, -29), ate: h, nome: 'Últimos 30 dias' };
  if (qual === 'ano')    return { de: h.slice(0,4) + '-01-01', ate: h, nome: 'Este ano' };
  if (qual === 'tudo')   return { de: '2000-01-01', ate: h, nome: 'Desde o começo' };
  return { de: h, ate: h, nome: 'Hoje' };
};
