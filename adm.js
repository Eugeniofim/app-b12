/* ============================================================================
   Estação B12 — painel do proprietário
   Nove painéis: Hoje · Painel · Caixa · Lançamentos · Contas · Relatórios ·
   Operação · Prospecção · Inteligência.
   Os números do mês corrente são de demonstração; os do histórico são reais,
   da planilha do cliente. Cada tela diz qual é qual.
   ========================================================================== */
var B12 = window.B12 || {};

(function () {
var NS = 'http://www.w3.org/2000/svg';
function el(t, a) { var e = document.createElementNS(NS, t);
  for (var k in a) e.setAttribute(k, a[k]); return e; }
function txt(e, s) { e.textContent = s; return e; }
/* dica ao passar o mouse e ao tocar: o valor nunca depende só da cor ou da altura */
function dica(el, texto) {
  var t = document.createElementNS(NS, 'title'); t.textContent = texto; el.appendChild(t);
  el.style.cursor = 'pointer';
  el.addEventListener('click', function (ev) {
    var svg = el.ownerSVGElement; if (!svg) return;
    var ant = svg.querySelector('.dica-toque'); if (ant) ant.remove();
    var b = el.getBBox(), g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'dica-toque');
    var x = b.x + b.width / 2, y = Math.max(12, b.y - 8);
    var r = document.createElementNS(NS, 'rect'), l = document.createElementNS(NS, 'text');
    l.setAttribute('x', x); l.setAttribute('y', y); l.setAttribute('text-anchor', 'middle');
    l.setAttribute('fill', '#E6F0F5'); l.setAttribute('font-size', '11'); l.setAttribute('font-weight', '700');
    l.textContent = texto; g.appendChild(r); g.appendChild(l); svg.appendChild(g);
    var lb = l.getBBox(); r.setAttribute('x', lb.x - 6); r.setAttribute('y', lb.y - 3);
    r.setAttribute('width', lb.width + 12); r.setAttribute('height', lb.height + 6);
    r.setAttribute('rx', 5); r.setAttribute('fill', '#071A28'); r.setAttribute('stroke', '#57D8C8'); r.setAttribute('stroke-width', '1');
    setTimeout(function () { if (g.parentNode) g.remove(); }, 2600);
    ev.stopPropagation();
  });
  return el;
}
function cor(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
var C = { turq:'#14A99A', turq3:'#57D8C8', azul:'#3C86B8', gelo3:'#6C8FA3',
          risco:'#1B4157', bom:'#2FA76A', ruim:'#D2564A', aten:'#D9932B' };

/* ---------------------------------------------------- número que sobe sozinho */
function subirNumero(nodo, alvo, fmt, ms) {
  /* sem animação quando a pessoa pediu menos movimento, e quando a tela está
     escondida — ali o requestAnimationFrame não roda e o número ficaria em 0 */
  if (document.hidden || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    nodo.textContent = fmt(alvo); return;
  }
  var t0 = performance.now(); ms = ms || 850;
  (function passo(t) {
    var k = Math.min(1, (t - t0) / ms);
    var e = 1 - Math.pow(1 - k, 3);
    nodo.textContent = fmt(alvo * e);
    if (k < 1) requestAnimationFrame(passo); else nodo.textContent = fmt(alvo);
  })(t0);
}
B12.animarPlacar = function (raiz) {
  (raiz || document).querySelectorAll('[data-sobe]').forEach(function (n) {
    var alvo = parseFloat(n.getAttribute('data-sobe'));
    var tipo = n.getAttribute('data-fmt') || 'brl';
    subirNumero(n, alvo, tipo === 'brl' ? function(v){return B12.brl(v);} :
      tipo === 'pct' ? function(v){return v.toFixed(0)+'%';} :
      function(v){return Math.round(v).toLocaleString('pt-BR');});
  });
};

/* ------------------------------------------------------------------ gráficos */
function eixoY(s, L, R, T, ph, max, fmt) {
  for (var i = 0; i <= 4; i++) {
    var v = max * i / 4, y = T + ph - (v / max) * ph;
    s.appendChild(el('line', { x1:L, x2:R, y1:y, y2:y, stroke:C.risco, 'stroke-width':1 }));
    s.appendChild(txt(el('text', { x:L-6, y:y+3.5, 'text-anchor':'end', fill:C.gelo3,
      'font-size':9, 'font-family':'ui-monospace,monospace' }), fmt(v)));
  }
}
function kk(v) { return v >= 1000 ? Math.round(v/1000) + 'k' : String(Math.round(v)); }

/* barras empilhadas (duas séries) */
function grafBarras(alvo, dados, opc) {
  opc = opc || {};
  var W = 480, H = opc.altura || 190, L = 40, R = 6, T = 10, B = 26;
  var pw = W-L-R, ph = H-T-B;
  var s = el('svg', { viewBox:'0 0 '+W+' '+H, class:'graf', role:'img' });
  var max = opc.max || Math.max.apply(null, dados.map(function(d){ return (d.a||0)+(d.b||0); })) * 1.14 || 1;
  /* 12/11/2026 — este gráfico só sabia falar dinheiro, e o painel novo conta
     GENTE. Barra de "quantas pessoas no sábado" vinha rotulada "R$ 30".
     `fmt` escolhe a língua da barra; sem ele, segue sendo real. */
  var fmt = opc.fmt || B12.brl;
  eixoY(s, L, W-R, T, ph, max, kk);
  var bw = pw / dados.length;
  dados.forEach(function (d, i) {
    var x = L + i*bw + bw*0.18, w = bw*0.64;
    function y(v){ return T + ph - (v/max)*ph; }
    if (d.vazio) {
      s.appendChild(dica(el('rect', { x:x, y:T, width:w, height:ph, fill:C.aten, opacity:.14, rx:2 }),
        (d.rot ? d.rot + ': ' : '') + 'sem registro'));
    } else {
      var ra = el('rect', { x:x, y:y(d.a), width:w, height:Math.max(ph-(y(d.a)-T),1),
        fill:d.cor || C.turq, rx:2 });
      dica(ra, (d.rot ? d.rot + ': ' : '') + fmt(d.a) + (d.b ? ' + ' + fmt(d.b) : ''));
      s.appendChild(ra);
      if (d.b) s.appendChild(dica(el('rect', { x:x, y:y(d.a+d.b), width:w,
        height:Math.max(y(d.a)-y(d.a+d.b),0), fill:C.azul, rx:2 }),
        (d.rot ? d.rot + ': ' : '') + fmt(d.b) + ' (total ' + fmt(d.a+d.b) + ')'));
      if (d.destaque) s.appendChild(txt(el('text', { x:x+w/2, y:y(d.a+(d.b||0))-5,
        'text-anchor':'middle', fill:C.turq3, 'font-size':10, 'font-weight':'700' }),
        fmt(d.a+(d.b||0))));
    }
    if (d.rot) s.appendChild(txt(el('text', { x:L+i*bw+bw/2, y:H-9, 'text-anchor':'middle',
      fill:C.gelo3, 'font-size':9, 'font-family':'ui-monospace,monospace' }), d.rot));
  });
  alvo.appendChild(s);
  /* desenho entrando */
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    s.querySelectorAll('rect').forEach(function (r, i) {
      var h = +r.getAttribute('height'), y = +r.getAttribute('y');
      r.setAttribute('height', 0); r.setAttribute('y', y + h);
      setTimeout(function () {
        r.style.transition = 'height .55s cubic-bezier(.22,.61,.36,1), y .55s cubic-bezier(.22,.61,.36,1)';
        r.setAttribute('height', h); r.setAttribute('y', y);
      }, 40 + i * 22);
    });
  }
  return s;
}

/* linha com área (projeção de caixa) */
function grafLinha(alvo, pontos, opc) {
  opc = opc || {};
  var W = 480, H = opc.altura || 170, L = 42, R = 8, T = 12, B = 24;
  var pw = W-L-R, ph = H-T-B;
  var s = el('svg', { viewBox:'0 0 '+W+' '+H, class:'graf', role:'img' });
  var vals = pontos.map(function(p){ return Number(p.v) || 0; });
  var max = Math.max.apply(null, vals) * 1.12, min = Math.min(0, Math.min.apply(null, vals) * 1.15);
  /* dia parado = série toda em zero = max e min iguais = divisão por zero e
     um gráfico cheio de NaN. Com teto mínimo, a linha deita no fundo, que é
     a verdade: não entrou nada. */
  if (!(max - min)) { max = 1; min = 0; }
  function y(v){ return T + ph - (((Number(v)||0)-min)/(max-min))*ph; }
  function x(i){ return L + (i/(pontos.length-1))*pw; }
  for (var i=0;i<=4;i++){ var v = min + (max-min)*i/4;
    s.appendChild(el('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:C.risco,'stroke-width':1}));
    s.appendChild(txt(el('text',{x:L-6,y:y(v)+3.5,'text-anchor':'end',fill:C.gelo3,
      'font-size':9,'font-family':'ui-monospace,monospace'}), kk(v))); }
  if (min < 0) s.appendChild(el('line',{x1:L,x2:W-R,y1:y(0),y2:y(0),stroke:C.ruim,
    'stroke-width':1.4,'stroke-dasharray':'4 3'}));
  var d = pontos.map(function(p,i){ return (i?'L':'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1); }).join(' ');
  var area = d + ' L ' + x(pontos.length-1).toFixed(1) + ' ' + y(min) + ' L ' + x(0) + ' ' + y(min) + ' Z';
  s.appendChild(el('path',{ d:area, fill:C.turq, opacity:.14 }));
  var lin = el('path',{ d:d, fill:'none', stroke:C.turq3, 'stroke-width':2.4,
    'stroke-linejoin':'round', 'stroke-linecap':'round' });
  s.appendChild(lin);
  pontos.forEach(function (p, i) {
    s.appendChild(dica(el('circle',{ cx:x(i), cy:y(p.v), r:9, fill:'transparent' }),
      (p.rot || ('ponto ' + (i+1))) + ': ' + B12.brl(p.v)));
    if (!p.marca) return;
    s.appendChild(el('circle',{ cx:x(i), cy:y(p.v), r:4, fill:C.turq3, stroke:'#071A28','stroke-width':2 }));
    s.appendChild(txt(el('text',{ x:x(i), y:y(p.v)-10,'text-anchor': i>pontos.length-3?'end':'middle',
      fill:C.turq3,'font-size':10,'font-weight':'700' }), B12.brl(p.v)));
  });
  pontos.forEach(function (p, i) {
    if (!p.rot) return;
    s.appendChild(txt(el('text',{ x:x(i), y:H-7,'text-anchor':'middle',fill:C.gelo3,
      'font-size':9,'font-family':'ui-monospace,monospace' }), p.rot));
  });
  alvo.appendChild(s);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var comp = lin.getTotalLength();
    lin.style.strokeDasharray = comp; lin.style.strokeDashoffset = comp;
    setTimeout(function(){ lin.style.transition='stroke-dashoffset 1.1s ease-out';
      lin.style.strokeDashoffset = 0; }, 60);
  }
  return s;
}

/* rosca de participação */
function grafRosca(alvo, fatias) {
  var W=160,H=160,r=62,cx=80,cy=80, total = fatias.reduce(function(s,f){return s+f.v;},0)||1;
  var s = el('svg',{ viewBox:'0 0 '+W+' '+H, class:'graf', role:'img',
    style:'max-width:160px;margin:0 auto' });
  var ang = -Math.PI/2;
  fatias.forEach(function (f, i) {
    var a = f.v/total * Math.PI*2, fim = ang + a;
    var x1=cx+r*Math.cos(ang), y1=cy+r*Math.sin(ang), x2=cx+r*Math.cos(fim), y2=cy+r*Math.sin(fim);
    var arco = el('path',{ d:'M '+cx+' '+cy+' L '+x1.toFixed(2)+' '+y1.toFixed(2)+
      ' A '+r+' '+r+' 0 '+(a>Math.PI?1:0)+' 1 '+x2.toFixed(2)+' '+y2.toFixed(2)+' Z',
      fill:f.cor, opacity:0 });
    dica(arco, (f.nome || '') + ': ' + B12.brl(f.v) + ' (' + Math.round(f.v/total*100) + '%)');
    s.appendChild(arco);
    setTimeout(function(){ arco.style.transition='opacity .4s'; arco.setAttribute('opacity',1); }, 60+i*80);
    ang = fim;
  });
  s.appendChild(el('circle',{ cx:cx, cy:cy, r:r*0.58, fill:'#0C2637' }));
  alvo.appendChild(s);
}

/* ============================================================== os painéis */
/* Seis grupos em vez de vinte abas soltas. A primeira tira é o assunto; a
   segunda é o que existe dentro dele. Nada foi removido — o que saiu de cima
   virou sub-aba. `so:'dono'` é cadeado de verdade: a funcionária não vê o
   grupo, e pedir a página pelo nome também não entra. */
var GRUPOS = [
  { id:'hoje',      nome:'Hoje',      sub:[['hoje','O dia'], ['agenda','Agenda']] },
  /* 12/11/2026, pedido do Eugênio: o Pátio saiu de "Horário de travessia" e
     veio para cá. Faz sentido na cabeça de quem atende: no balcão a pessoa
     chega e o atendente cadastra DUAS coisas — a travessia dela e o carro
     que ela deixou. São o mesmo momento, a mesma conversa. Horário de
     travessia volta a ser só a escala da lancha. */
  /* 24/11/2026, "excluir marinheiros": a sub-aba saiu. O cadastro de
     marinheiro era uma tela inteira para uma equipe que não muda — do mesmo
     jeito que a de funcionários saiu em 18/11. Quem levou a lancha continua
     sendo escrito à mão no atendimento, que é como ele já fazia no papel.
     A tela `pMarinheiros` fica no código, sem porta: se ele pedir de volta,
     é uma linha. Os dados em B12.DB.marinheiros não são tocados. */
  { id:'balcao',    nome:'Cadastro',
    sub:[['balcao','Náutico'], ['patio','Estacionamento'],
         ['clientes','Clientes'], ['prosp','Prospecção']] },
  /* "Quem volta" morava em Hoje e o Eugênio foi procurar a criação dos
     horários de retorno aqui, na Travessia — que é onde a cabeça dele põe
     horário. Mudou de lugar: horário de ida e horário de volta no mesmo
     grupo, lado a lado. */
  { id:'travessia', nome:'Horários de retorno',
                    /* 12/11/2026: "Na Ilha" saiu da tira de abas a pedido do
                       Eugênio — mas a TELA não foi apagada. Ela é a única que
                       lista quem está na Ilha sem volta marcada, com o botão de
                       WhatsApp para correr atrás, e é para ela que aponta um dos
                       três avisos das 18h. Agora ela aparece dentro de "Volta",
                       que é a tela de trazer gente de volta. Ver PAGINAS. */
                    sub:[['volta','Quem volta'], ['escala','Horários'], ['reservas','Reservas']] },
  /* Avisos era sub-aba de Clientes e o Eugênio não achou em dois dias.
     Funcionalidade que não se acha é funcionalidade que não existe. */
  /* 24/11/2026, dele: "mensagem e notificações — como podemos deixar isso
     mais homogêneo e no mesmo lugar? Pois umas vão pro WhatsApp e outras vão
     pro notificações push e e-mail. Como fazer, pra deixar mais fluido?"

     Estavam em dois lugares por acidente de história: as MENSAGENS nasceram
     como modelos de WhatsApp e foram parar dentro do Cadastro; os AVISOS
     nasceram como push e viraram grupo próprio. Mas para quem usa é uma
     coisa só — "falar com o cliente" — e o canal é um detalhe do final.

     Agora é um grupo: **Falar com o cliente**. Dentro dele, a ordem é a da
     cabeça de quem vai falar:
       Mandar       → escolhe o texto, escolhe quem, escolhe o canal
       Mensagens    → os textos guardados
       Quem recebe  → ligar o aviso no celular, ver quem está inscrito */
  { id:'avisos',    nome:'Falar com o cliente',
    sub:[['msgs','Mandar'], ['avisos','Quem recebe']] },
  { id:'dinheiro',  nome:'Financeiro', so:'dono',
    sub:[['painel','Painel'], ['caixa','Caixa'], ['lanc','Lançamentos'],
         ['contas','Contas'], ['relat','Relatórios'], ['contador','Contador'],
         ['precos','Preços']] },
  /* 12/11/2026, pedido do Eugênio: a barra de cima fica só com o que ele abre
     TODO DIA. A Visão geral é leitura de dono — entra aqui, em primeiro, que
     é onde ele vai olhar quando quiser o retrato do negócio. */
  /* 07/12/2026, pedido do Eugênio: "dentro do PAINEL B12 (funcionários)
     liberar tudo o que tem no do proprietário mas sem acesso a FINANCEIRO".
     O grupo deixou de ser cadeado inteiro: a equipe entra e vê o que serve
     para TOCAR a operação. O que mostra DINHEIRO do negócio (Visão geral,
     Travessias e Estacionamento em números, Gestão, Inteligência) continua
     só do dono — senão o Financeiro estaria trancado pela frente e aberto
     pelos fundos. Dados (nuvem, backup, PIN) e Assistente também ficam:
     o Assistente alcança TODAS as abas, então quem o abre lê o caixa. */
  { id:'estacao',   nome:'Estação B12',
    /* "em números" porque estas três são LEITURA: gráfico e total do período.
       Quem opera o estacionamento vai em Cadastro → Estacionamento. Sem o
       sufixo, a palavra "Estacionamento" apareceria em duas abas diferentes
       do mesmo app, levando a telas que não fazem a mesma coisa. */
    sub:[['visao','Visão geral', 'dono'],
         ['vtravessia','Travessias em números', 'dono'],
         ['vpatio','Estacionamento em números', 'dono'],
         ['gestao','Gestão', 'dono'],
         ['sobre','A empresa'], ['manut','Manutenção'], ['oper','Operação'],
         ['dados','Dados', 'dono'], ['intel','Inteligência', 'dono'],
         ['ia','Assistente', 'dono']] },
];


/* ================================================================ VISÃO GERAL
   12/11/2026. O Dhalsin pediu "um overview legal da empresa", com gráfico e
   relatório por semana e por mês. São três telas, e a divisão é a cabeça dele:
   O NEGÓCIO (tudo junto) · TRAVESSIAS (o barco) · ESTACIONAMENTO (o pátio).

   Regra de desenho que vale nas três: número grande em cima, gráfico embaixo,
   e UMA frase em português dizendo o que o gráfico quer dizer. Painel que só
   mostra barra obriga a pessoa a interpretar — e quem anota no papel não vai
   interpretar barra, vai procurar a frase. */
var VISAO_PER = 'mes30';
var VISAO_ATALHOS = [['hoje','Hoje'], ['semana','7 dias'], ['mes30','30 dias'],
                     ['mes','Este mês'], ['ano','Este ano']];

function visaoPeriodo() { return B12.periodo(VISAO_PER); }
function pessoasFmt(n) {
  var x = Math.round(n * 10) / 10;
  return String(x).replace('.', ',') + (x === 1 ? ' pessoa' : ' pessoas');
}

function faixaPeriodo(raiz, titulo, explica) {
  var p = visaoPeriodo();
  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>' + titulo + '</h3>' +
    '<p>' + explica + '</p>' +
    '<div class="chips" style="margin-top:11px">' +
    VISAO_ATALHOS.map(function (a) {
      return '<button type="button" class="chip' + (a[0] === VISAO_PER ? ' on' : '') +
        '" data-per="' + a[0] + '">' + a[1] + '</button>'; }).join('') +
    '</div>' +
    '<p class="ajuda" style="margin-top:9px">' + p.nome + ' · de ' + B12.dataBR(p.de) +
    ' a ' + B12.dataBR(p.ate) + '</p></div>'
  ));
  raiz.querySelectorAll('[data-per]').forEach(function (b) {
    b.onclick = function () { VISAO_PER = b.dataset.per; B12.admDesenhar(abaAtual); };
  });
  return p;
}

/* "Nada neste período" dito com todas as letras, em vez de gráfico vazio */
function nadaAqui(raiz, oque) {
  raiz.appendChild(bloco(
    '<div class="cx entra entra-1"><h3>Nada ' + oque + ' neste período</h3>' +
    '<p>Não é erro do app: não há registro entre essas duas datas. ' +
    'Escolha um período maior ali em cima.</p></div>'
  ));
}

/* ------------------------------------------------------- O NEGÓCIO */
function pVisao(raiz) {
  var p = faixaPeriodo(raiz, 'O negócio',
    'Tudo o que entrou e saiu, e quanta gente passou. O dinheiro aqui vem dos ' +
    'lançamentos do Financeiro — não do que foi combinado na reserva.');
  var v = B12.visaoGeral(p.de, p.ate);
  if (v.vazio) return nadaAqui(raiz, 'aconteceu');

  var lucro = v.entradas - v.saidasDinheiro;
  raiz.appendChild(bloco(
    '<div class="placar entra entra-1">' +
      tile(v.pessoas, 'Pessoas levadas', 'n') +
      tile(v.travessias, 'Travessias', 'n') +
      tile(v.entradas, 'Entrou', 'brl') +
      tile(lucro, 'Sobrou', 'brl', lucro < 0 ? 'ruim' : '') +
    '</div>'
  ));
  raiz.appendChild(bloco(
    '<div class="placar entra entra-1">' +
      tile(Math.round(v.ocupacao * 100), 'Ocupação do barco %', 'n') +
      tile(Math.round(v.porPessoa), 'Cada pessoa deixou', 'brl') +
      tile(v.carros, 'Carros no pátio', 'n') +
      tile(Math.round(v.porDiaMedia * 10) / 10, 'Pessoas por dia', 'n') +
    '</div>'
  ));

  /* --- o ano mês a mês --- */
  var meses = B12.visaoPorMes(12);
  var temMes = meses.some(function (m) { return m.pessoas || m.entradas; });
  var g = document.createElement('div'); g.className = 'cx entra entra-2';
  g.innerHTML = '<h3>Os últimos 12 meses</h3><p>Quanto entrou em cada mês. ' +
    'É aqui que a temporada aparece: a barra alta é o mês que paga o ano.</p>';
  raiz.appendChild(g);
  if (temMes) {
    grafBarras(g, meses.map(function (m, i) {
      return { a: m.entradas, rot: m.mes, destaque: i === meses.length - 1,
               vazio: !m.entradas };
    }), { altura: 185 });
    var melhor = meses.slice().sort(function (a,b) { return b.entradas - a.entradas; })[0];
    if (melhor.entradas) {
      g.appendChild(bloco('<p class="ajuda" style="margin-top:10px">Melhor mês do período: <b>' +
        melhor.mes + '/' + String(melhor.ano).slice(2) + '</b>, com ' + B12.brl(melhor.entradas) +
        /* "e 0 pessoas" é a frase que faz o dono desconfiar do painel inteiro:
           acontece quando o dinheiro do mês foi registrado e as reservas não. */
        (melhor.pessoas ? ' e ' + B12.n(melhor.pessoas) + ' pessoas' : '') + '.</p>'));
    }
  } else {
    g.appendChild(bloco('<p class="ajuda" style="margin-top:10px">Ainda não há ' +
      'lançamento em nenhum dos 12 meses. Os números aparecem conforme ele registrar.</p>'));
  }

  /* --- dia da semana --- */
  var d = document.createElement('div'); d.className = 'cx entra entra-3';
  d.innerHTML = '<h3>Qual dia enche</h3><p>Média de pessoas em cada dia da semana, ' +
    'dentro do período escolhido. Serve para decidir onde pôr marinheiro a mais.</p>';
  raiz.appendChild(d);
  var maxDia = Math.max.apply(null, v.porDiaSemana.map(function (x) { return x.media; }));
  grafBarras(d, v.porDiaSemana.map(function (x) {
    return { a: Math.round(x.media * 10) / 10, rot: x.curto, vazio: x.dias === 0,
             destaque: maxDia > 0 && x.media === maxDia };
  }), { altura: 160, fmt: pessoasFmt });
  if (v.melhorDiaSemana && v.melhorDiaSemana.media > 0) {
    d.appendChild(bloco('<p class="ajuda" style="margin-top:10px"><b>' +
      v.melhorDiaSemana.nome + '</b> é o dia mais cheio: ' +
      (Math.round(v.melhorDiaSemana.media * 10) / 10).toString().replace('.', ',') +
      ' pessoas em média.</p>'));
  }

  /* --- de onde vem o dinheiro --- */
  var cats = Object.keys(v.porCat).filter(function (c) {
    return (B12.ENTRADAS || []).indexOf(c) >= 0 && v.porCat[c] > 0;
  });
  if (cats.length) {
    var cores = [C.turq, C.azul, C.turq3, C.aten, C.gelo3];
    var r = document.createElement('div'); r.className = 'cx entra entra-4';
    r.innerHTML = '<h3>De onde vem o dinheiro</h3>' +
      '<p>A travessia é o carro-chefe; o pátio é o que trabalha sozinho.</p>';
    raiz.appendChild(r);
    var fat = cats.map(function (c, i) {
      return { v: v.porCat[c], cor: cores[i % cores.length], nome: c };
    }).sort(function (a, b) { return b.v - a.v; });
    grafRosca(r, fat);
    var somaFat = fat.reduce(function (s, f) { return s + f.v; }, 0) || 1;
    r.appendChild(bloco('<div class="leg">' + fat.map(function (f) {
      return '<span><i style="background:' + f.cor + '"></i>' + esc(f.nome) + ' · ' +
        Math.round(f.v / somaFat * 100) + '%</span>'; }).join('') + '</div>'));
  }

  /* --- de onde vem a gente --- */
  if (v.topCidades.length || v.topPousadas.length) {
    var o = document.createElement('div'); o.className = 'cx entra entra-5';
    o.innerHTML = '<h3>De onde vem a gente</h3>' +
      '<p>Cidade sai da ficha do cliente; pousada sai da reserva. ' +
      'Os dois campos são preenchidos no cadastro do balcão.</p>';
    raiz.appendChild(o);
    if (v.topCidades.length) {
      var mx = v.topCidades[0].v;
      o.appendChild(bloco('<div class="faixa-sec" style="margin:14px 0 0"><div class="tit">' +
        '<h2>Cidades</h2></div></div>' + v.topCidades.map(function (c) {
          return '<div style="margin-top:9px"><div style="display:flex;' +
            'justify-content:space-between;font-size:13px;margin-bottom:4px"><span>' +
            esc(c.nome) + '</span><b class="num">' + B12.n(c.v) + '</b></div>' +
            '<div class="medidor"><i style="width:' + (c.v / mx * 100).toFixed(1) +
            '%"></i></div></div>'; }).join('')));
    }
    if (v.topPousadas.length) {
      var mp = v.topPousadas[0].v;
      o.appendChild(bloco('<div class="faixa-sec" style="margin:16px 0 0"><div class="tit">' +
        '<h2>Pousadas que mandam gente</h2></div></div>' + v.topPousadas.map(function (c) {
          return '<div style="margin-top:9px"><div style="display:flex;' +
            'justify-content:space-between;font-size:13px;margin-bottom:4px"><span>' +
            esc(c.nome) + '</span><b class="num">' + B12.n(c.v) + '</b></div>' +
            '<div class="medidor"><i style="width:' + (c.v / mp * 100).toFixed(1) +
            '%;background:' + C.azul + '"></i></div></div>'; }).join('') +
        '<p class="ajuda" style="margin-top:11px">Esta é a lista da comissão de ' +
        'hospedagem: quem aparece aqui em cima é quem vale uma conversa.</p>'));
    }
  }

  /* --- quem mais viajou --- */
  if (v.topClientes.length) {
    raiz.appendChild(bloco(
      '<div class="cx entra entra-6"><h3>Quem mais levou gente</h3>' +
      '<p>No período escolhido, somando todas as reservas da mesma pessoa.</p>' +
      '<div class="rolagem"><table class="tabela" style="margin-top:11px">' +
      '<tr><th>Cliente</th><th style="text-align:right">Pessoas</th></tr>' +
      v.topClientes.map(function (c) {
        return '<tr><td>' + esc(c.nome) + '</td><td class="n">' + B12.n(c.v) + '</td></tr>';
      }).join('') + '</table></div></div>'
    ));
  }

  /* --- formas de pagamento --- */
  var pgs = Object.keys(v.porPg).filter(function (k) { return v.porPg[k] > 0; })
    .sort(function (a, b) { return v.porPg[b] - v.porPg[a]; });
  if (pgs.length) {
    raiz.appendChild(bloco(
      '<div class="cx entra entra-6"><h3>Como as pessoas pagaram</h3>' +
      '<p>Cada ponto de taxa de maquininha sai daqui. Pix não tem taxa.</p>' +
      pgs.map(function (k) {
        return linhaBarra(B12.pgNome(k), v.porPg[k], v.entradas, k === 'pix' ? C.turq : C.azul);
      }).join('') + '</div>'
    ));
  }
}

/* ------------------------------------------------------- TRAVESSIAS */
function pVTravessia(raiz) {
  var p = faixaPeriodo(raiz, 'Travessias',
    'O barco: quanta gente andou, em que horário, para onde, e quanto do ' +
    'barco foi aproveitado.');
  var v = B12.visaoGeral(p.de, p.ate);
  if (!v.lugares && !v.pessoas) return nadaAqui(raiz, 'saiu');

  var vazios = v.lugares - v.ocupados;
  raiz.appendChild(bloco(
    '<div class="placar entra entra-1">' +
      tile(v.pessoas, 'Pessoas', 'n') +
      tile(v.travessias, 'Travessias', 'n') +
      tile(Math.round(v.ocupacao * 100), 'Barco cheio %', 'n') +
      tile(vazios, 'Lugares vazios', 'n', vazios > v.ocupados ? 'ruim' : '') +
    '</div>'
  ));
  raiz.appendChild(bloco(
    '<div class="cx entra entra-1"><p>Foram <b>' + B12.n(v.lugares) + ' lugares</b> ' +
    'oferecidos e <b>' + B12.n(v.ocupados) + '</b> ocupados. ' +
    (v.ocupacao >= 0.75
      ? 'O barco está saindo cheio — é hora de pensar em horário novo.'
      : v.ocupacao >= 0.45
        ? 'Dá para encaixar mais gente nos horários que saem vazios, abaixo.'
        : 'Há muito lugar sobrando: vale concentrar as saídas em menos horários ' +
          'e gastar menos combustível.') + '</p>' +
    (v.criancas ? '<p class="ajuda" style="margin-top:8px">Dessas pessoas, <b>' +
      B12.n(v.criancas) + '</b> eram crianças.</p>' : '') + '</div>'
  ));

  /* --- por horário --- */
  var horas = Object.keys(v.porHorario).sort();
  if (horas.length) {
    var h = document.createElement('div'); h.className = 'cx entra entra-2';
    h.innerHTML = '<h3>Qual horário enche</h3><p>Pessoas levadas em cada horário de ' +
      'saída, no período. Barra baixa é horário que sai quase vazio.</p>';
    raiz.appendChild(h);
    var maxH = Math.max.apply(null, horas.map(function (k) { return v.porHorario[k].pessoas; }));
    grafBarras(h, horas.map(function (k) {
      return { a: v.porHorario[k].pessoas, rot: k, vazio: !v.porHorario[k].pessoas,
               destaque: maxH > 0 && v.porHorario[k].pessoas === maxH };
    }), { altura: 165, fmt: pessoasFmt });
    h.appendChild(bloco('<div class="rolagem"><table class="tabela" style="margin-top:12px">' +
      '<tr><th>Horário</th><th style="text-align:right">Saídas</th>' +
      '<th style="text-align:right">Pessoas</th><th style="text-align:right">Cheio</th></tr>' +
      horas.map(function (k) {
        var x = v.porHorario[k], oc = x.lugares ? x.pessoas / x.lugares : 0;
        return '<tr><td>' + k + '</td><td class="n">' + x.saidas + '</td>' +
          '<td class="n">' + B12.n(x.pessoas) + '</td><td class="n" style="color:' +
          (oc >= 0.7 ? C.bom : oc >= 0.35 ? C.aten : C.ruim) + '">' +
          Math.round(oc * 100) + '%</td></tr>'; }).join('') + '</table></div>'));
  }

  /* --- por dia da semana --- */
  var d = document.createElement('div'); d.className = 'cx entra entra-3';
  d.innerHTML = '<h3>Qual dia enche</h3><p>Total de pessoas em cada dia da semana.</p>';
  raiz.appendChild(d);
  var maxD = Math.max.apply(null, v.porDiaSemana.map(function (x) { return x.total; }));
  grafBarras(d, v.porDiaSemana.map(function (x) {
    return { a: x.total, rot: x.curto, vazio: x.dias === 0,
             destaque: maxD > 0 && x.total === maxD };
  }), { altura: 160, fmt: pessoasFmt });

  /* --- destino --- */
  var dest = Object.keys(v.porDestino).filter(function (k) { return v.porDestino[k] > 0; });
  if (dest.length) {
    var t = document.createElement('div'); t.className = 'cx entra entra-4';
    t.innerHTML = '<h3>Para onde a gente vai</h3>' +
      '<p>Encantadas e Brasília são praias diferentes da mesma ilha, e quem ' +
      'desembarca em cada uma procura coisa diferente.</p>';
    raiz.appendChild(t);
    var cores2 = [C.turq, C.azul, C.turq3, C.aten];
    var fat2 = dest.map(function (k, i) {
      return { v: v.porDestino[k], cor: cores2[i % cores2.length], nome: k };
    }).sort(function (a, b) { return b.v - a.v; });
    grafRosca(t, fat2);
    var som2 = fat2.reduce(function (s, f) { return s + f.v; }, 0) || 1;
    t.appendChild(bloco('<div class="leg">' + fat2.map(function (f) {
      return '<span><i style="background:' + f.cor + '"></i>' + esc(f.nome) + ' · ' +
        B12.n(f.v) + ' (' + Math.round(f.v / som2 * 100) + '%)</span>'; }).join('') + '</div>'));
  }

  /* --- os dias do período, um a um --- */
  var dias = Object.keys(v.porDia).sort().reverse().slice(0, 30);
  if (dias.length) {
    var maxDd = Math.max.apply(null, dias.map(function (k) { return v.porDia[k]; }));
    raiz.appendChild(bloco(
      '<div class="cx entra entra-5"><h3>Dia a dia</h3>' +
      '<p>Os últimos ' + dias.length + ' dias com movimento, do mais recente ' +
      'para o mais antigo.</p>' +
      dias.map(function (k) {
        var nome = B12.DIAS_SEMANA[B12.diaDaSemana(k)].slice(0, 3);
        return '<div style="margin-top:9px"><div style="display:flex;' +
          'justify-content:space-between;font-size:13px;margin-bottom:4px">' +
          '<span>' + B12.dataBR(k) + ' <span style="color:var(--gelo-3)">' + nome +
          '</span></span><b class="num">' + B12.n(v.porDia[k]) + '</b></div>' +
          '<div class="medidor"><i style="width:' + (v.porDia[k] / maxDd * 100).toFixed(1) +
          '%"></i></div></div>'; }).join('') + '</div>'
    ));
  }
}

/* ------------------------------------------------------- ESTACIONAMENTO */
function pVPatio(raiz) {
  var p = faixaPeriodo(raiz, 'Estacionamento',
    'O pátio: quantos carros entraram, quantas diárias renderam e quanto ' +
    'isso representa ao lado da travessia.');
  var v = B12.visaoGeral(p.de, p.ate);
  var dentroAgora = (B12.DB.patio || []).filter(function (x) { return !x.saidaReal; });
  var receitaPatio = v.porCat['Estacionamento'] || 0;
  var receitaTrav = v.porCat['Travessias'] || 0;

  raiz.appendChild(bloco(
    '<div class="placar entra entra-1">' +
      tile(v.carros, 'Carros que entraram', 'n') +
      tile(v.diarias, 'Diárias', 'n') +
      tile(receitaPatio, 'Rendeu', 'brl') +
      tile(dentroAgora.length, 'No pátio agora', 'n') +
    '</div>'
  ));

  if (!v.carros && !dentroAgora.length) return nadaAqui(raiz, 'entrou no pátio');

  if (receitaTrav + receitaPatio > 0) {
    var parte = receitaPatio / (receitaTrav + receitaPatio);
    raiz.appendChild(bloco(
      '<div class="cx entra entra-1"><h3>O pátio ao lado da travessia</h3>' +
      '<p>O pátio é <b>' + Math.round(parte * 100) + '%</b> do que entra, e é a parte ' +
      'que rende sem o barco sair do lugar.</p>' +
      linhaBarra('Travessias', receitaTrav, receitaTrav + receitaPatio, C.turq) +
      linhaBarra('Estacionamento', receitaPatio, receitaTrav + receitaPatio, C.azul) +
      '</div>'
    ));
  }

  if (v.carros) {
    var media = v.diarias / v.carros;
    raiz.appendChild(bloco(
      '<div class="cx entra entra-2"><h3>Quanto tempo o carro fica</h3>' +
      '<p>Em média <b>' + (Math.round(media * 10) / 10).toString().replace('.', ',') +
      ' diárias</b> por carro. ' + (media >= 2
        ? 'Quem deixa o carro costuma dormir na ilha — vale casar com a pousada parceira.'
        : 'A maioria vai e volta no mesmo dia.') + '</p>' +
      (receitaPatio && v.diarias
        ? '<p class="ajuda" style="margin-top:8px">Cada diária rendeu, em média, ' +
          B12.brl(Math.round(receitaPatio / v.diarias)) + '.</p>' : '') + '</div>'
    ));
  }

  /* --- carros por dia da semana de entrada --- */
  var porSem = [0,0,0,0,0,0,0];
  (B12.DB.patio || []).forEach(function (x) {
    if (x.entrada >= p.de && x.entrada <= p.ate) porSem[B12.diaDaSemana(x.entrada)]++;
  });
  if (porSem.some(function (n) { return n > 0; })) {
    var s = document.createElement('div'); s.className = 'cx entra entra-3';
    s.innerHTML = '<h3>Que dia o pátio enche</h3>' +
      '<p>Dia em que o carro ENTRA. É esse dia que precisa de vaga livre.</p>';
    raiz.appendChild(s);
    var maxS = Math.max.apply(null, porSem);
    grafBarras(s, B12.DIAS_SEMANA.map(function (n, i) {
      return { a: porSem[i], rot: n.slice(0,3), vazio: !porSem[i],
               destaque: porSem[i] === maxS, cor: C.azul };
    }), { altura: 155, fmt: function (n) { return B12.n(n) + (n === 1 ? ' carro' : ' carros'); } });
  }

  /* --- quem está lá agora --- */
  if (dentroAgora.length) {
    var hoje = B12.hoje();
    raiz.appendChild(bloco(
      '<div class="cx entra entra-4"><h3>No pátio agora</h3>' +
      '<p>' + dentroAgora.length + (dentroAgora.length === 1 ? ' carro' : ' carros') +
      ' sem saída registrada. Quem passou da data prevista aparece em vermelho.</p>' +
      '<div class="rolagem"><table class="tabela" style="margin-top:11px">' +
      '<tr><th>Placa</th><th>Dono</th><th style="text-align:right">Entrou</th>' +
      '<th style="text-align:right">Diárias</th></tr>' +
      dentroAgora.slice(0, 40).map(function (x) {
        var dd = B12.diasEntre(x.entrada, hoje);
        var passou = x.saidaPrevista && x.saidaPrevista < hoje;
        return '<tr><td><b>' + esc(x.placa || '—') + '</b></td><td>' + esc(x.nome || '—') +
          '</td><td class="n">' + B12.dataBR(x.entrada) + '</td>' +
          '<td class="n" style="color:' + (passou ? C.ruim : 'inherit') + '">' + dd +
          (passou ? ' ⚠' : '') + '</td></tr>'; }).join('') +
      '</table></div></div>'
    ));
  }
}

/* "Volta" desenha as duas: quem volta e quem está na Ilha sem volta marcada.
   Eram duas abas e viraram uma tela só, na ordem da conversa. */
function pVoltaComIlha(raiz) { pVolta(raiz); pNaIlha(raiz); }

var PAGINAS = { hoje:pHoje, volta:pVoltaComIlha, painel:pPainel, caixa:pCaixa, lanc:pLanc,
  contas:pContas, relat:pRelat, oper:pOper, prosp:pProsp, intel:pIntel,
  clientes:pClientes, patio:pPatio, manut:pManut, gestao:pGestao, escala:pEscala,
  msgs:pMsgs, dados:pDados, precos:pPrecos, ia:pIA, balcao:pBalcao,
  marinheiros:pMarinheiros, avisos:pAvisos, sobre:pSobre, reservas:pReservas,
  contador:pContador, agenda:pAgenda,
  visao:pVisao, vtravessia:pVTravessia, vpatio:pVPatio };

/* Grupos e sub-abas que este papel pode ver. Nunca confie na tela: quem pedir
   uma página fechada cai no primeiro grupo que ele pode abrir. */
function gruposVisiveis() {
  return GRUPOS.filter(function (g) { return !g.so || B12.pode(g.so); });
}
function subsVisiveis(g) {
  return g.sub.filter(function (s) { return !s[2] || B12.pode(s[2]); });
}
function grupoDe(pag) {
  var achou = null;
  GRUPOS.forEach(function (g) {
    g.sub.forEach(function (s) { if (s[0] === pag) achou = g; });
  });
  return achou;
}

var abaAtual = 'hoje';

B12.admDesenhar = function (aba) {
  /* aceita o id de um grupo ('dinheiro') ou de uma página ('caixa') */
  var g = null;
  if (aba) {
    var porGrupo = GRUPOS.filter(function (x) { return x.id === aba; })[0];
    if (porGrupo && !PAGINAS[aba]) { g = porGrupo; abaAtual = subsVisiveis(g)[0][0]; }
    else { abaAtual = aba; g = grupoDe(aba); }
  } else g = grupoDe(abaAtual);

  /* porta fechada: cai no primeiro grupo que este papel abre */
  var vis = gruposVisiveis();
  var sub = g ? subsVisiveis(g) : [];
  if (!g || (g.so && !B12.pode(g.so)) || !sub.length ||
      !sub.some(function (s) { return s[0] === abaAtual; })) {
    g = vis[0]; sub = subsVisiveis(g); abaAtual = sub[0][0];
  }

  var raiz = document.getElementById('adm-corpo');
  var barra = document.getElementById('adm-abas');

  barra.innerHTML = vis.map(function (x) {
    return '<button class="aba' + (x.id === g.id ? ' on' : '') + '" data-grupo="' + x.id +
      '"' + (x.id === g.id ? ' aria-current="page"' : '') + '>' + x.nome + '</button>';
  }).join('');
  barra.querySelectorAll('.aba').forEach(function (b) {
    b.onclick = function () { B12.admDesenhar(b.dataset.grupo);
      barra.scrollTo({ left: b.offsetLeft - 60, behavior:'smooth' }); };
  });
  var ativa = barra.querySelector('.aba.on');
  if (ativa) barra.scrollLeft = Math.max(0, ativa.offsetLeft - 60);
  function fim() { barra.classList.toggle('fim', barra.scrollLeft + barra.clientWidth >= barra.scrollWidth - 4); }
  barra.onscroll = fim; fim();

  /* segunda tira: só aparece quando o grupo tem mais de um lugar dentro */
  var sb = document.getElementById('adm-subabas');
  if (sb) {
    if (sub.length > 1) {
      sb.hidden = false;
      sb.innerHTML = sub.map(function (s) {
        return '<button class="subaba' + (s[0] === abaAtual ? ' on' : '') + '" data-aba="' + s[0] +
          '"' + (s[0] === abaAtual ? ' aria-current="page"' : '') + '>' + s[1] + '</button>';
      }).join('');
      sb.querySelectorAll('.subaba').forEach(function (b) {
        b.onclick = function () { B12.admDesenhar(b.dataset.aba); };
      });
      var sa = sb.querySelector('.subaba.on');
      if (sa) sb.scrollLeft = Math.max(0, sa.offsetLeft - 50);
    } else { sb.hidden = true; sb.innerHTML = ''; }
  }

  raiz.innerHTML = '';
  /* 13/11/2026: a aba fica marcada no corpo para o estilo poder dar um layout
     próprio a uma tela que precisa (o Cadastro, que é um formulário e não uma
     pilha de cartões). Sem isto, só existe a coluna de jornal para todas. */
  raiz.dataset.aba = abaAtual;
  (PAGINAS[abaAtual] || pHoje)(raiz);
  B12.animarPlacar(raiz);
  B12.ligarLupa('');
  raiz.scrollIntoView({ block:'nearest' });
  /* 12/11/2026: o tutorial NÃO se oferece mais sozinho. Ele pulava na frente
     do Dhalsin no meio do trabalho — e balão que aparece sem ser chamado, numa
     tela que a pessoa já sabe usar, é estorvo. Continua inteiro no botão "?"
     do topo, para quem quiser chamar. */
};

/* ------------------------------------------------------------------- LUPA
   Uma caixa só, no topo, que vale em qualquer aba. O balcão digita o código
   do voucher e a pessoa aparece. Também acha por nome, WhatsApp e placa.
   A mesma caixa serve o painel do dono e a tela da equipe — muda só o sufixo
   dos ids, porque as duas telas existem ao mesmo tempo no HTML. */
var lupasLigadas = {};
B12.ligarLupa = function (suf) {
  suf = suf || '';
  var cx = document.getElementById('q-reserva' + suf);
  var res = document.getElementById('q-res' + suf);
  var lim = document.getElementById('q-limpa' + suf);
  if (!cx || !res) return;
  if (lupasLigadas[suf]) { pintarLupa(suf, cx.value); return; }
  lupasLigadas[suf] = true;

  cx.oninput = function () { pintarLupa(suf, cx.value); };
  cx.onkeydown = function (ev) {
    if (ev.key === 'Escape') { cx.value = ''; pintarLupa(suf, ''); cx.blur(); }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      var um = res.querySelector('[data-res]');
      if (um) um.click();
    }
  };
  if (lim) lim.onclick = function () { cx.value = ''; pintarLupa(suf, ''); cx.focus(); };
};

function pintarLupa(suf, termo) {
  var res = document.getElementById('q-res' + suf);
  var lim = document.getElementById('q-limpa' + suf);
  if (!res) return;
  var t = String(termo || '').trim();
  if (lim) lim.hidden = !t;
  if (t.length < 2) { res.hidden = true; res.innerHTML = ''; return; }

  var achados = B12.buscarReservas(t);
  res.hidden = false;
  if (!achados.length) {
    res.innerHTML = '<div class="lr-vazio">Nada com &ldquo;' + esc(t) + '&rdquo;. ' +
      'Tente só os quatro números do código.</div>';
    return;
  }
  var hoje = B12.hoje(), dono = B12.pode('dono');
  res.innerHTML = achados.map(function (r) {
    var conta = dono ? B12.contaDaReserva(r.id) : null;
    var aberta = conta && !(conta.jaPago && !conta.estacionamento) && conta.total > 0;
    var quando = r.ida === hoje ? 'hoje' : B12.dataBR(r.ida);
    return '<button type="button" data-res="' + r.id + '">' +
      '<span><span class="lr-cod">' + esc(r.cod) + '</span>' +
      '<span class="lr-nome">' + esc(r.nome) + '</span>' +
      '<span class="lr-sub">' + r.pax + (r.pax > 1 ? ' pessoas' : ' pessoa') +
        ' · ida ' + quando + (r.placa ? ' · ' + esc(r.placa) : '') + '</span></span>' +
      (aberta ? '<span class="lr-cod" style="color:var(--ouro)">a receber</span>' : '') +
      '</button>';
  }).join('');
  res.querySelectorAll('[data-res]').forEach(function (b) {
    b.onclick = function () {
      B12.fichaReserva(b.dataset.res, function () {
        if (suf) { if (B12.pintarEquipe) B12.pintarEquipe(); }
        else B12.admDesenhar();
      });
    };
  });
}

function bloco(html) { var d = document.createElement('div'); d.innerHTML = html; return d; }

/* ------------------------------------------------------------------- HOJE */
/* ============================================================== HOJE
   O DIÁRIO DE BORDO. É a tela que o Dhalsin abre todo dia, e ele vem do
   papel — então ela segue a ordem do dia, não a ordem do banco de dados:

     1. que dia é hoje, e quanta gente viaja
     2. o que precisa de você AGORA (só aparece quando existe)
     3. o dinheiro de hoje, com a forma dos últimos dias
     4. quem está na Ilha
     5. o que vem pela frente

   O QUE SAIU DAQUI: "ligue a nuvem", "avisos no celular", "modo demonstração".
   São coisas que se resolvem UMA VEZ e ocupavam a tela que ele vê TODO DIA.
   Viraram uma linha só no topo, que some quando tudo estiver resolvido. */
function pHoje(raiz) {
  var hoje = B12.hoje();
  var d = B12.resumoDia(hoje);
  var n = B12.naIlha(hoje) || {};
  var idas = B12.saidasDoDia(hoje, 'ida'), voltas = B12.saidasDoDia(hoje, 'volta');
  var pax = idas.reduce(function (t, s) { return t + (s.ocupadas || 0); }, 0);
  var DIAS = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
  var MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto',
               'setembro','outubro','novembro','dezembro'];
  var dt = new Date(hoje + 'T12:00');

  /* ---- a linha de pendências de configuração, em vez de três cartões ---- */
  pendenciasDeConfig(raiz);

  /* ---- 1. o dia ---- */
  raiz.appendChild(bloco(
    '<div class="db-dia entra">' +
      '<div class="db-data"><b>' + dt.getDate() + '</b>' +
      '<span>' + DIAS[dt.getDay()] + '<br>' + MESES[dt.getMonth()] + '</span></div>' +
      '<div class="db-gente">' +
        '<div class="db-num">' + pax + '</div>' +
        '<div class="db-rot">' + (pax === 1 ? 'pessoa viaja hoje' : 'pessoas viajam hoje') + '</div>' +
        '<div class="db-sub">' + idas.length + (idas.length === 1 ? ' saída' : ' saídas') +
        ' · ' + voltas.length + (voltas.length === 1 ? ' retorno' : ' retornos') + '</div>' +
      '</div>' +
    '</div>'));

  /* ---- 2. o que precisa de você (só quando existe) ---- */
  blocoLembretes(raiz);

  /* ---- 3. o dinheiro de hoje ---- */
  var serie = [];
  for (var i = 13; i >= 0; i--) {
    var dia = B12.diaMais(hoje, -i);
    serie.push({ r: B12.dataBR(dia).slice(0, 5), v: B12.resumoDia(dia).entradas });
  }
  var bD = bloco(
    '<div class="db-cartao entra entra-1">' +
      '<div class="db-cab"><span>Entrou hoje</span>' +
      '<button type="button" class="mini-btn" data-ir-caixa>Ver o caixa</button></div>' +
      '<div class="db-valor">' + B12.brl(d.entradas) + '</div>' +
      (d.saidas ? '<div class="db-sub">saiu ' + B12.brl(d.saidas) + '</div>' : '') +
      '<div class="db-graf" id="db-graf"></div>' +
      '<div class="db-pe">os últimos 14 dias</div>' +
    '</div>');
  raiz.appendChild(bD);
  try { grafLinha(bD.querySelector('#db-graf'), serie, { altura: 120, brl: true }); } catch (e) {}

  /* ---- 3b. o panorama de quem volta: hoje e amanhã, nome por nome.
     24/11/2026, "dentro do Hoje a B12 precisa ter um panorama geral de todos
     os clientes para gerir bem: saber quem volta no dia seguinte, no dia de
     hoje, enfim". Os dois blocos usam o mesmo código, só muda o dia. ---- */
  blocoVoltamAmanha(raiz, hoje, 'hoje');
  blocoVoltamAmanha(raiz, B12.diaMais(hoje, 1), 'amanhã');

  /* ---- 4. quem está na Ilha ---- */
  var naIlha = (n.agora || []).length;
  var voltamHoje = (n.voltam || []).length;
  if (naIlha) {
    raiz.appendChild(bloco(
      '<div class="db-cartao entra entra-2">' +
        '<div class="db-cab"><span>Na Ilha agora</span>' +
        '<button type="button" class="mini-btn" data-ir-ilha>Ver quem</button></div>' +
        '<div class="db-valor">' + naIlha + '<small>' +
        (naIlha === 1 ? ' pessoa' : ' pessoas') + '</small></div>' +
        (voltamHoje ? '<div class="db-sub"><b>' + voltamHoje + '</b> volta' +
          (voltamHoje > 1 ? 'm' : '') + ' hoje</div>' : '') +
      '</div>'));
  }

  /* ---- 5. o que vem pela frente ---- */
  var prox = [];
  for (var k = 1; k <= 7; k++) {
    var dia2 = B12.diaMais(hoje, k);
    var v = (B12.naIlha(dia2) || {}).voltam || [];
    var sai = B12.saidasDoDia(dia2, 'ida');
    if (v.length || sai.length) prox.push({ dia: dia2, voltam: v.length, saidas: sai.length });
  }
  if (prox.length) {
    raiz.appendChild(bloco(
      '<div class="db-cartao entra entra-3">' +
        '<div class="db-cab"><span>Os próximos dias</span>' +
        '<button type="button" class="mini-btn" data-ir-volta>Quem volta</button></div>' +
        '<div class="db-prox">' + prox.map(function (x) {
          var dd = new Date(x.dia + 'T12:00');
          return '<div class="db-prox-d"><b>' + dd.getDate() + '</b>' +
            '<span>' + ['dom','seg','ter','qua','qui','sex','sáb'][dd.getDay()] + '</span>' +
            '<i>' + (x.voltam ? x.voltam + ' volta' + (x.voltam > 1 ? 'm' : '') : '—') + '</i></div>';
        }).join('') + '</div>' +
      '</div>'));
  }

  raiz.querySelectorAll('[data-ir-caixa]').forEach(function (b) {
    b.onclick = function () { B12.admDesenhar('caixa'); }; });
  raiz.querySelectorAll('[data-ir-ilha]').forEach(function (b) {
    b.onclick = function () { B12.admDesenhar('volta'); }; });
  raiz.querySelectorAll('[data-ir-volta]').forEach(function (b) {
    b.onclick = function () { B12.admDesenhar('volta'); }; });
}

/* Configuração não é diário. As três coisas que se resolvem UMA VEZ (nuvem,
   avisos, demonstração) viram uma linha só — e somem quando resolvidas. */
function pendenciasDeConfig(raiz) {
  var falta = [];
  if (B12.emDemo && B12.emDemo())
    falta.push({ t: 'Sair do modo demonstração', d: 'os números na tela são inventados', aba: 'dados' });
  if (!B12.nuvLogado || !B12.nuvLogado())
    falta.push({ t: 'Entrar na nuvem', d: 'sem isso os dados ficam só neste aparelho', aba: 'dados' });
  /* 12/11/2026 — este if comparava o OBJETO devolvido por avEstado() com o
     TEXTO 'ligado'. Objeto nunca é igual a texto, então a linha "Ligar os
     avisos" NUNCA saía da lista: o Dhalsin ligaria o aviso e o app seguiria
     cobrando dele para sempre. O resto do app já lia .ligado (ver pAgenda).
     E a aba certa é Notificações, que é onde mora o botão. */
  if (B12.avEstado && !B12.avEstado().ligado)
    falta.push({ t: 'Ligar os avisos no celular', d: 'para saber sem abrir o app', aba: 'avisos' });
  if (!falta.length) return;

  var b = bloco(
    '<details class="db-config entra"><summary>' +
    '<span class="db-cfg-n">' + falta.length + '</span>' +
    '<span class="db-cfg-t">' + (falta.length === 1 ? 'coisa para ajustar' : 'coisas para ajustar') + '</span>' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>' +
    '<div class="db-cfg-lista">' + falta.map(function (f) {
      return '<button type="button" class="db-cfg-item" data-cfg="' + f.aba + '">' +
        '<span><b>' + f.t + '</b><small>' + f.d + '</small></span>' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>';
    }).join('') + '</div></details>');
  raiz.appendChild(b);
  b.querySelectorAll('[data-cfg]').forEach(function (x) {
    x.onclick = function () { B12.admDesenhar(x.dataset.cfg); };
  });
}

function tile(v, k, fmt, cls) {
  return '<div class="pl ' + (cls||'') + '"><div class="v num" data-sobe="' + v +
    '" data-fmt="' + fmt + '">' + (fmt==='brl'?B12.brl(0):'0') + '</div><div class="k">' + k + '</div></div>';
}
/* ----------------------------------------------------------------- PAINEL */
function pPainel(raiz) {
  var ym = B12.mesAtual(), hoje = B12.hoje();
  var mes = B12.resumoMes(ym);
  var diaMesN = +hoje.slice(8);
  var ant = B12.resumoMesAte(B12.mesMais(ym,-1), diaMesN);   /* mesmo período, não o mês todo */
  var antCheio = B12.resumoMes(B12.mesMais(ym,-1));
  var dia = B12.resumoDia(hoje);
  var sem = B12.periodo(B12.diaMais(hoje,-6), hoje);
  var diaMes = +hoje.slice(8), diasNoMes = new Date(+ym.slice(0,4), +ym.slice(5,7), 0).getDate();
  var previsao = Math.round(mes.entradas / diaMes * diasNoMes);
  var varMes = ant.entradas ? (mes.entradas - ant.entradas)/ant.entradas : 0;

  raiz.appendChild(bloco(
    '<div class="grade2 entra">' +
      mini('Hoje', B12.brl(dia.faturamento), dia.travessias + ' travessias') +
      mini('Semana', B12.brl(sem.entradas), 'últimos 7 dias') +
      mini('Mês', B12.brl(mes.entradas), diaMes + ' de ' + diasNoMes + ' dias') +
      mini('Lucro estimado', B12.brl(mes.lucro), 'margem ' + (mes.margem*100).toFixed(0) + '%') +
    '</div>' +
    '<div class="cx entra entra-1"><h3>Entradas e saídas do mês</h3>' +
      linhaBarra('Entradas', mes.entradas, mes.entradas, C.bom) +
      linhaBarra('Saídas', mes.saidas, mes.entradas, C.ruim) +
      linhaBarra('Taxa de cartão', mes.taxa, mes.entradas, C.aten) +
      '<div style="display:flex;justify-content:space-between;margin-top:12px;padding-top:11px;' +
      'border-top:1px solid var(--noite-risco);font-size:17px;font-weight:750">' +
      '<span>Sobrou</span><span style="color:' + (mes.lucro>=0?C.turq3:C.ruim) + '">' +
      B12.brl(mes.lucro) + '</span></div></div>' +
    '<div class="grade2 entra entra-2">' +
      mini('Saldo em caixa', B12.brl(B12.saldo()), 'hoje') +
      mini('Contra o mês passado', B12.pct(varMes),
        ant.entradas ? 'até o dia ' + diaMesN + ', dos dois meses' : 'sem base') +
      mini('Previsão de fechamento', B12.brl(previsao),
        antCheio.entradas ? 'mês passado fechou ' + B12.brl(antCheio.entradas) : 'no ritmo de hoje') +
      mini('Meta do mês', B12.brl(B12.DB.ajustes.metaMensal),
        Math.round(mes.entradas/B12.DB.ajustes.metaMensal*100) + '% atingido') +
    '</div>'
  ));
  var g = document.createElement('div'); g.className = 'cx entra entra-3';
  g.innerHTML = '<h3>De onde vem a receita do mês</h3>';
  raiz.appendChild(g);
  var cats = ['Travessias','Estacionamento','Passeios','Comissões de hospedagem'];
  var cores = [C.turq, C.azul, C.turq3, C.aten];
  var fat = cats.map(function (c, i) { return { v: mes.porCat[c]||0, cor: cores[i], nome:c }; })
                .filter(function(f){ return f.v > 0; });
  grafRosca(g, fat);
  g.appendChild(bloco('<div class="leg">' + fat.map(function (f) {
    return '<span><i style="background:' + f.cor + '"></i>' + f.nome + ' · ' +
      Math.round(f.v/mes.entradas*100) + '%</span>'; }).join('') + '</div>'));
}
function mini(k, v, s) {
  return '<div class="mini"><div class="k">' + k + '</div><div class="v num">' + v +
    '</div><div class="s">' + s + '</div></div>';
}
function linhaBarra(nome, v, base, c) {
  var p = base ? Math.min(100, v/base*100) : 0;
  return '<div style="margin-top:11px"><div style="display:flex;justify-content:space-between;' +
    'font-size:13px;margin-bottom:5px"><span>' + nome + '</span><b class="num">' + B12.brl(v) + '</b></div>' +
    '<div class="medidor"><i style="width:' + p.toFixed(1) + '%;background:' + c + '"></i></div></div>';
}

/* ------------------------------------------------------------------ CAIXA */
function pCaixa(raiz) {
  var p7 = B12.projecao(7), p15 = B12.projecao(15), p30 = B12.projecao(30), p60 = B12.projecao(60);
  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Quanto você terá disponível</h3>' +
    '<p>Somando o que está em caixa, as contas com data marcada e a receita esperada pela ' +
    'sazonalidade real dos seus 11 anos.</p></div>' +
    '<div class="placar entra entra-1">' +
      tile(p7.fim,'Em 7 dias','brl') + tile(p15.fim,'Em 15 dias','brl') +
      tile(p30.fim,'Em 30 dias','brl') + tile(p60.fim,'Em 60 dias','brl',
        p60.fim < B12.DB.ajustes.reservaMinima ? 'alerta' : 'destaque') +
      tile(p60.aPagar,'A pagar (60d)','brl') + tile(p60.aReceber,'A receber (60d)','brl') +
    '</div>'
  ));
  var g = document.createElement('div'); g.className = 'cx entra entra-2';
  g.innerHTML = '<h3>A curva dos próximos 60 dias</h3>';
  raiz.appendChild(g);
  var pts = [];
  for (var d = 0; d <= 60; d += 5) {
    var pr = B12.projecao(d);
    pts.push({ v: pr.fim, rot: d%15===0 ? (d===0?'hoje':d+'d') : '', marca: d===60 });
  }
  grafLinha(g, pts, { altura:170 });
  g.appendChild(bloco('<div class="leg"><span><i style="background:' + C.turq3 +
    '"></i>saldo projetado</span><span><i style="background:' + C.ruim +
    '"></i>linha do zero</span></div>'));

  /* quanto posso retirar */
  var q = document.createElement('div'); q.className = 'cx entra entra-3';
  q.innerHTML =
    '<h3>Quanto posso retirar?</h3>' +
    '<p>Digite quanto quer tirar da empresa. A conta é aritmética, não é palpite: dá para ' +
    'abrir e ver de onde veio cada número.</p>' +
    '<label>Quero retirar</label>' +
    '<input id="q-valor" type="number" step="500" value="10000" inputmode="numeric">' +
    '<div id="q-resposta"></div>';
  raiz.appendChild(q);
  var campo = q.querySelector('#q-valor');
  function responder() {
    var v = Math.max(0, +campo.value || 0), r = B12.retirada(v);
    q.querySelector('#q-resposta').innerHTML =
      '<div class="cx ' + (r.ok ? 'bom' : 'aviso') + '" style="margin:14px 0 0">' +
      '<h3>' + (r.ok ? 'Retirada segura: ' + B12.brl(r.seguro)
                     : B12.brl(v) + ' comprometeria sua reserva') + '</h3>' +
      '<p>' + (r.ok
        ? 'Depois de tirar ' + B12.brl(v) + ', ainda sobram ' + B12.brl(r.em60 - v) +
          ' em 60 dias, acima da reserva mínima de ' + B12.brl(r.reservaMinima) + '.'
        : 'O máximo seguro hoje é ' + B12.brl(r.seguro) + '. Tirar ' + B12.brl(v) +
          ' deixaria ' + B12.brl(r.faltaria) + ' abaixo da reserva de baixa temporada.') +
      '</p></div>' +
      '<table class="tabela" style="margin-top:12px">' +
      lin('Saldo em caixa hoje', r.saldoHoje) +
      lin('Receita esperada em 60 dias', r.previsto) +
      lin('Contas a receber', r.aReceber) +
      lin('Contas a pagar', -r.aPagar) +
      lin('Reserva de baixa temporada', -r.reservaMinima) +
      '<tr><td style="font-weight:750">Folga para retirada</td><td class="n" style="color:' +
      (r.seguro>0?C.turq3:C.ruim) + '">' + B12.brl(r.seguro) + '</td></tr></table>' +
      '<p style="font-size:12px;color:var(--gelo-3);margin-top:10px">A reserva mínima está em ' +
      B12.brl(r.reservaMinima) + ' porque janeiro faz dez vezes junho. O valor certo é o que o ' +
      'Dhalsin considerar intocável — é uma pergunta aberta.</p>';
  }
  campo.oninput = responder; responder();
}
function lin(nome, v) {
  return '<tr><td>' + nome + '</td><td class="n" style="color:' +
    (v<0?C.ruim:'inherit') + '">' + (v<0?'− ':'') + B12.brl(Math.abs(v)) + '</td></tr>';
}

/* ------------------------------------------------------------ LANÇAMENTOS */
var filtroLanc = 'todos';
function pLanc(raiz) {
  var ym = B12.mesAtual();
  var L = B12.DB.lancamentos.filter(function (l) { return l.data.slice(0,7) === ym; })
    .filter(function (l) { return filtroLanc === 'todos' || l.tipo === filtroLanc; })
    .sort(function (a,b) { return a.data < b.data ? 1 : -1; });
  var r = B12.resumoMes(ym);
  raiz.appendChild(bloco(
    '<div class="grade2 entra">' +
      mini('Entradas do mês', B12.brl(r.entradas), B12.DB.lancamentos.filter(function(l){
        return l.data.slice(0,7)===ym && l.tipo==='entrada';}).length + ' lançamentos') +
      mini('Saídas do mês', B12.brl(r.saidas), B12.DB.lancamentos.filter(function(l){
        return l.data.slice(0,7)===ym && l.tipo==='saida';}).length + ' lançamentos') +
    '</div>' +
    '<div style="display:flex;gap:6px;padding:0 12px" class="entra entra-1">' +
    ['todos','entrada','saida'].map(function (f) {
      return '<button class="aba' + (filtroLanc===f?' on':'') + '" data-f="' + f + '">' +
        (f==='todos'?'Tudo':f==='entrada'?'Entradas':'Saídas') + '</button>'; }).join('') +
    '</div>'
  ));
  raiz.querySelectorAll('[data-f]').forEach(function (b) {
    b.onclick = function () { filtroLanc = b.dataset.f; B12.admDesenhar('lanc'); };
  });
  var acoes = bloco('<div class="grade2" style="margin:12px">' +
    '<button class="btn pri" style="margin:0" id="b-nova-entrada">+ Entrada</button>' +
    '<button class="btn sec" style="margin:0" id="b-nova-saida">+ Saída</button></div>');
  raiz.appendChild(acoes);
  acoes.querySelector('#b-nova-entrada').onclick = function () {
    B12.formLancamento('entrada', {}, function(){ B12.admDesenhar('lanc'); }); };
  acoes.querySelector('#b-nova-saida').onclick = function () {
    B12.formLancamento('saida', {}, function(){ B12.admDesenhar('lanc'); }); };
  var lista = document.createElement('div'); lista.className = 'lista entra entra-2';
  lista.innerHTML = L.length ? L.map(function (l) {
    return '<div class="linha toca" data-lanc="' + l.id + '">' +
      '<span class="tag">' + B12.dataBR(l.data).slice(0,5) + '</span>' +
      '<div class="d"><b>' + l.desc + '</b><small>' + l.cat + ' · ' + l.centro + ' · ' + l.pg +
      (l.investimento ? ' <span class="pilula inv">investimento</span>' : '') +
      (l.origem === 'mao' ? '' : ' · automático') + '</small></div>' +
      '<span class="v ' + (l.tipo==='entrada'?'ent':'sai') + '">' +
      (l.tipo==='entrada'?'+':'−') + ' ' + B12.brl(l.valor) + '</span></div>';
  }).join('') : '<div class="vazio"><b>Nada lançado ainda</b>' +
    '<p>Toque em + Entrada ou + Saída para o primeiro lançamento do mês.</p></div>';
  raiz.appendChild(lista);
  lista.querySelectorAll('[data-lanc]').forEach(function (li) {
    li.onclick = function () {
      var l = B12.DB.lancamentos.filter(function(x){ return x.id === li.dataset.lanc; })[0];
      if (!l) return;
      B12.formLancamento(l.tipo, l, function(){ B12.admDesenhar('lanc'); });
    };
  });
  raiz.appendChild(bloco(
    '<div class="cx nota"><h3>Como isso vai funcionar de verdade</h3>' +
    '<p>A reserva do turista vira entrada sozinha. Para o resto, a tela de digitação é de ' +
    'teclado: Tab anda, Enter salva e abre a linha de baixo, a data já vem preenchida e a ' +
    'categoria repete a última. Também dá para colar linhas direto do Excel.</p></div>'));
}

/* ----------------------------------------------------------------- CONTAS */
function pContas(raiz) {
  var hoje = B12.hoje();
  var pagar = B12.DB.contas.filter(function(c){ return c.tipo==='pagar' && !c.paga; })
    .sort(function(a,b){ return a.venc < b.venc ? -1 : 1; });
  var receber = B12.DB.contas.filter(function(c){ return c.tipo==='receber' && !c.paga; })
    .sort(function(a,b){ return a.venc < b.venc ? -1 : 1; });
  var somaP = pagar.reduce(function(s,c){return s+c.valor;},0);
  var somaR = receber.reduce(function(s,c){return s+c.valor;},0);
  raiz.appendChild(bloco(
    '<div class="grade2 entra">' +
      mini('A pagar', B12.brl(somaP), pagar.length + ' contas em aberto') +
      mini('A receber', B12.brl(somaR), receber.length + ' contas') +
    '</div>' +
    '<div class="cx aviso entra entra-1"><h3>O lembrete que o cliente pediu</h3>' +
    '<p>Cada conta marcada avisa no app e por e-mail no dia certo, e monta a mensagem pronta ' +
    'de WhatsApp. Envio automático pelo WhatsApp exige a API oficial da Meta, com custo por ' +
    'conversa — por isso o disparo fica a um toque, não sozinho.</p></div>'
  ));
  raiz.appendChild(bloco('<div class="faixa-sec"><div class="tit"><h2>A pagar</h2></div></div>'));
  var l1 = document.createElement('div'); l1.className = 'lista entra entra-2';
  l1.innerHTML = pagar.map(function (c) {
    var atrasada = c.venc < hoje, perto = c.venc <= B12.diaMais(hoje,7);
    return '<div class="linha"><span class="tag" style="' +
      (atrasada?'background:#3A1B18;color:#E88A7E':perto?'background:#33270F;color:#F0B95C':'') + '">' +
      B12.dataBR(c.venc).slice(0,5) + '</span><div class="d"><b>' + c.desc + '</b>' +
      '<small>' + c.cat + ' · ' + c.centro + (c.fixa?' · fixa':'') + '</small></div>' +
      '<span class="v sai">' + B12.brl(c.valor) + '</span></div>';
  }).join('') || '<div class="vazio"><b>Nenhuma conta em aberto</b></div>';
  raiz.appendChild(l1);
  raiz.appendChild(bloco('<div class="faixa-sec"><div class="tit"><h2>A receber</h2></div></div>'));
  var l2 = document.createElement('div'); l2.className = 'lista entra entra-3';
  l2.innerHTML = receber.map(function (c) {
    return '<div class="linha"><span class="tag">' + B12.dataBR(c.venc).slice(0,5) + '</span>' +
      '<div class="d"><b>' + c.desc + '</b><small>' + c.cat + '</small></div>' +
      '<span class="v ent">' + B12.brl(c.valor) + '</span></div>';
  }).join('') || '<div class="vazio"><b>Nada a receber</b></div>';
  raiz.appendChild(l2);
}

/* ------------------------------------------------------------- RELATÓRIOS */
/* ======================================== RELATÓRIO POR MÊS, ANO E PERÍODO
   13/10/2026. Antes esta aba só mostrava o mês corrente e os gráficos da
   planilha. O Dhalsin pediu para escolher o recorte — e para ver o
   HISTÓRICO separado do que o app registra.

   Separado, e não somado, porque são duas contabilidades diferentes: a
   planilha tem 12.267 lançamentos de 2015 a 2025, com 45 meses em branco e
   913 linhas sem data; o app tem o que foi digitado desde que ele começou.
   Juntar os dois num número só esconderia os buracos da planilha. */
var relRecorte = { modo:'mes', de:'', ate:'' };

function blocoRelatorio(raiz) {
  var hoje = B12.hoje(), ym = B12.mesAtual();
  function limites() {
    if (relRecorte.modo === 'mes')  return [ym + '-01', ym + '-31', 'mês de ' + B12.mesBR(ym)];
    if (relRecorte.modo === 'ano')  return [hoje.slice(0,4) + '-01-01', hoje.slice(0,4) + '-12-31',
                                            'ano de ' + hoje.slice(0,4)];
    if (relRecorte.modo === 'tudo') return ['2000-01-01', '2099-12-31', 'tudo que existe'];
    var de = relRecorte.de || (hoje.slice(0,4) + '-01-01'), ate = relRecorte.ate || hoje;
    return [de, ate, B12.dataBR(de) + ' a ' + B12.dataBR(ate)];
  }
  var L = limites(), de = L[0], ate = L[1], nome = L[2];
  var r = B12.relatorio(de, ate), h = B12.historico(de, ate);
  var cats = Object.keys(r.porCat).map(function (k) { return [k, r.porCat[k]]; })
    .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 12);
  var anos = Object.keys(h.porAno).sort();

  var b = bloco(
    '<div class="cx entra"><h3>Relatório</h3>' +
    '<p>Escolha o recorte. O que o app registrou e o que está na planilha ' +
    'antiga aparecem <b>separados</b> — são duas contabilidades, e somar as duas ' +
    'esconderia os buracos da planilha.</p>' +
    '<div class="chips" style="margin-top:12px" id="rel-modos">' +
      [['mes','Este mês'], ['ano','Este ano'], ['periodo','Escolher período'], ['tudo','Tudo']]
        .map(function (o) {
          return '<button type="button" class="chip' + (o[0] === relRecorte.modo ? ' on' : '') +
            '" data-relmodo="' + o[0] + '">' + o[1] + '</button>'; }).join('') +
    '</div>' +
    (relRecorte.modo === 'periodo'
      ? '<div class="par" style="margin-top:12px">' +
        '<div><label for="rel-de">De</label><input type="date" id="rel-de" value="' + de + '"></div>' +
        '<div><label for="rel-ate">Até</label><input type="date" id="rel-ate" value="' + ate + '"></div>' +
        '</div>' : '') +
    '<p class="ajuda" style="margin-top:10px">Mostrando: <b>' + esc(nome) + '</b></p></div>' +

    '<div class="faixa-sec"><div class="tit"><h2>No app</h2>' +
    '<span style="font-size:12px;color:var(--gelo-3)">' + r.lancamentos + ' lançamentos</span>' +
    '</div></div>' +
    '<div class="placar entra entra-1" style="margin-top:0">' +
      tile(r.entradas, 'Entradas', 'brl', 'destaque') +
      tile(r.saidas, 'Saídas', 'brl') +
      tile(r.resultado, 'Resultado', 'brl', r.resultado < 0 ? 'alerta' : '') +
      tile(r.passageiros, 'Passageiros', 'n') +
    '</div>' +
    (r.demo ? '<div class="cx aviso entra" style="margin-top:0"><h3>' + r.demo +
      ' deste período são de demonstração</h3><p>Some tudo em Estação → Dados, no botão ' +
      '“Começar a usar valendo”.</p></div>' : '') +
    (cats.length
      ? '<div class="cx entra entra-2"><h3>Por categoria</h3><div class="rolagem">' +
        '<table class="tabela" style="margin-top:8px">' + cats.map(function (c) {
          return '<tr><td>' + esc(c[0]) + '</td><td class="n">' + B12.brl(c[1]) + '</td></tr>';
        }).join('') + '</table></div></div>'
      : '<div class="cx entra entra-2"><p>Nenhum lançamento neste recorte.</p></div>') +

    '<div class="faixa-sec"><div class="tit"><h2>Na planilha antiga</h2>' +
    '<span style="font-size:12px;color:var(--gelo-3)">' + h.meses +
    (h.meses === 1 ? ' mês' : ' meses') + '</span></div></div>' +
    (h.meses
      ? '<div class="placar entra entra-3" style="margin-top:0">' +
          tile(h.total, 'Receita', 'brl', 'destaque') +
          tile(h.passageiros, 'Passageiros', 'n') +
          tile(h.viagens, 'Viagens', 'n') +
          tile(h.estacionamento, 'Estacionamento', 'brl') +
        '</div>' +
        '<div class="cx entra entra-4"><h3>Ano a ano</h3><div class="rolagem">' +
        '<table class="tabela" style="margin-top:8px">' +
        '<tr><th>Ano</th><th class="n">Meses</th><th class="n">Passageiros</th><th class="n">Receita</th></tr>' +
        anos.map(function (a) {
          var x = h.porAno[a];
          return '<tr><td>' + a + '</td><td class="n">' + x.meses + '</td><td class="n">' +
            B12.n(x.passageiros) + '</td><td class="n">' +
            B12.brl(x.receita + x.estacionamento) + '</td></tr>'; }).join('') +
        '</table></div>' +
        '<p class="ajuda" style="margin-top:9px">Da planilha de 2015 a 2025: ' +
        B12.n(B12.HIST_RESUMO.lancamentos) + ' lançamentos, ' +
        B12.HIST_RESUMO.mesesEmBranco + ' meses sem registro nenhum e ' +
        B12.n(B12.HIST_RESUMO.semDataValida) + ' linhas sem data válida. ' +
        'Por isso ela não entra na conta do app.</p></div>'
      : '<div class="cx entra entra-3"><p>A planilha antiga não tem nada neste recorte ' +
        '(ela vai de ' + B12.mesBR(B12.HIST_RESUMO.primeiro) + ' a ' +
        B12.mesBR(B12.HIST_RESUMO.ultimo) + ').</p></div>')
  );
  raiz.appendChild(b);

  b.querySelectorAll('[data-relmodo]').forEach(function (x) {
    x.onclick = function () { relRecorte.modo = x.dataset.relmodo; B12.admDesenhar('relat'); };
  });
  var cde = b.querySelector('#rel-de'), cate = b.querySelector('#rel-ate');
  if (cde) cde.onchange = function () { relRecorte.de = cde.value; B12.admDesenhar('relat'); };
  if (cate) cate.onchange = function () { relRecorte.ate = cate.value; B12.admDesenhar('relat'); };
}

function pRelat(raiz) {
  var ym = B12.mesAtual(), r = B12.resumoMes(ym);
  blocoRelatorio(raiz);
  blocoAparelhos(raiz);
  /* taxa de cartão por forma */
  var formas = Object.keys(r.porPg).map(function (p) {
    return { pg:p, v:r.porPg[p], taxa: Math.round(r.porPg[p] * (B12.DB.ajustes.taxas[p]||0)) };
  }).sort(function(a,b){ return b.v - a.v; });
  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Quanto a maquininha levou <span class="selo-demo">demonstração</span></h3>' +
    '<p>O cliente pediu para "analisar qual porcentagem". Metade do faturamento histórico dele ' +
    'passa por crédito, então cada ponto de taxa vale dinheiro.</p>' +
    '<div class="rolagem"><table class="tabela" style="margin-top:11px">' +
    '<tr><th>Forma</th><th style="text-align:right">Recebido</th>' +
    '<th style="text-align:right">Taxa</th><th style="text-align:right">Custo</th></tr>' +
    formas.map(function (f) {
      return '<tr><td>' + B12.pgNome(f.pg) + '</td><td class="n">' + B12.brl(f.v) + '</td>' +
        '<td class="n">' + ((B12.DB.ajustes.taxas[f.pg]||0)*100).toFixed(2).replace('.',',') + '%</td>' +
        '<td class="n" style="color:' + (f.taxa?C.ruim:C.bom) + '">' +
        (f.taxa? '− '+B12.brl(f.taxa) : 'zero') + '</td></tr>'; }).join('') +
    '<tr><td style="font-weight:750">Total</td><td class="n">' + B12.brl(r.entradas) +
    '</td><td></td><td class="n" style="color:' + C.ruim + '">− ' + B12.brl(r.taxa) + '</td></tr>' +
    '</table></div>' +
    '<p style="font-size:12px;margin-top:9px">As taxas usadas são de mercado. Trocar pelas ' +
    'reais da maquininha dele é um campo em Ajustes.</p></div>'
  ));
  /* de onde vêm os clientes — dado REAL */
  var g = document.createElement('div'); g.className = 'cx entra entra-1';
  g.innerHTML = '<h3>De onde vêm os clientes <span class="selo-demo selo-real">dado real</span></h3>' +
    '<p>Da coluna "Cliente" da planilha, com 12.267 lançamentos. Hoje esse campo mistura ' +
    'pousada, tipo de cliente e nome de pessoa — no app vira campo separado, e o relatório ' +
    'de comissão de hospedagem passa a existir.</p>';
  raiz.appendChild(g);
  var maxO = B12.HIST_ORIGEM[0][1];
  g.appendChild(bloco('<div style="margin-top:12px">' + B12.HIST_ORIGEM.slice(0,10).map(function (o) {
    return '<div style="margin-bottom:9px"><div style="display:flex;justify-content:space-between;' +
      'font-size:12.5px;margin-bottom:4px"><span>' + o[0] + '</span><b class="num">' +
      B12.n(o[1]) + '</b></div><div class="medidor"><i style="width:' +
      (o[1]/maxO*100).toFixed(1) + '%"></i></div></div>'; }).join('') + '</div>'));

  /* resultado por serviço */
  var s = document.createElement('div'); s.className = 'cx entra entra-2';
  s.innerHTML = '<h3>Resultado por serviço</h3>';
  raiz.appendChild(s);
  var cats = B12.ENTRADAS.map(function (c) { return { nome:c, v: r.porCat[c]||0 }; })
    .filter(function(x){ return x.v>0; });
  s.appendChild(bloco('<div class="rolagem"><table class="tabela" style="margin-top:8px">' +
    cats.map(function (c) {
      return '<tr><td>' + c.nome + '</td><td class="n">' + B12.brl(c.v) + '</td>' +
        '<td class="n" style="color:var(--gelo-3)">' + Math.round(c.v/r.entradas*100) + '%</td></tr>';
    }).join('') + '</table></div>'));

  /* 12/11/2026 — a lista das maiores despesas da planilha antiga saiu a
     pedido dele. O que importa agora é a despesa DESTE mês, que já está no
     Financeiro, e não a de 2018. */
}

/* ---------------------------------------------------------------- OPERAÇÃO */
function pOper(raiz) {
  var hoje = B12.hoje();
  var idas = B12.saidasDoDia(hoje,'ida'), voltas = B12.saidasDoDia(hoje,'volta');
  var pax = idas.reduce(function(s,x){return s+x.ocupadas;},0);
  /* 12/11/2026 — a tabela de abastecimento de 2015 a 2021 saiu daqui a pedido
     dele. A ficha da lancha fica: é o que a equipe precisa saber de cabeça. */
  raiz.appendChild(bloco(
    '<div class="placar entra">' +
      tile(idas.length,'Saídas hoje','n') + tile(pax,'Passageiros','n') +
      tile(voltas.length,'Retornos','n') +
    '</div>' +
    '<div class="cx entra entra-1"><h3>Lancha 01</h3>' +
    '<div class="rolagem"><table class="tabela" style="margin-top:8px">' +
    '<tr><td>Motor</td><td class="n">225 HP</td></tr>' +
    '<tr><td>Capacidade</td><td class="n">12 passageiros</td></tr>' +
    '</table></div></div>'
  ));
  raiz.appendChild(bloco('<div class="faixa-sec"><div class="tit"><h2>Saídas de hoje</h2>' +
    '<button>Ida</button></div></div>'));
  var l = document.createElement('div'); l.className = 'lista entra entra-2';
  l.innerHTML = idas.map(function (s) {
    var cheio = s.ocupadas / s.vagas;
    return '<div class="linha"><span class="tag">' + s.hora + '</span>' +
      '<div class="d"><b>' + s.destino + '</b><small>' + s.marinheiro + ' · ' +
      s.ocupadas + ' de ' + s.vagas + ' lugares</small>' +
      '<div class="medidor" style="margin-top:6px"><i style="width:' + (cheio*100).toFixed(0) +
      '%;background:' + (cheio>0.85?C.aten:C.turq) + '"></i></div></div></div>';
  }).join('');
  raiz.appendChild(l);

  raiz.appendChild(bloco('<div class="faixa-sec"><div class="tit"><h2>Horários de retorno</h2></div>' +
    '<p style="font-size:12.5px;color:var(--gelo-3);padding:0 0 8px">São estes que o turista vê ' +
    'no app dele no dia da volta, para escolher o seu.</p></div>'));
  var l2 = document.createElement('div'); l2.className = 'lista entra entra-3';
  l2.innerHTML = voltas.map(function (s) {
    return '<div class="linha"><span class="tag">' + s.hora + '</span><div class="d">' +
      '<b>Retorno para Pontal do Sul</b><small>' + s.ocupadas + ' de ' + s.vagas +
      ' lugares reservados</small></div></div>'; }).join('');
  raiz.appendChild(l2);
}

/* -------------------------------------------------------------- PROSPECÇÃO */
function pProsp(raiz) {
  /* funil do exemplo do próprio briefing */
  var funil = [
    ['Notificações enviadas', 1240, C.azul],
    ['Abriram o app', 486, '#1E7FA8'],
    ['Viram um passeio', 97, C.turq],
    ['Fizeram reserva', 31, C.turq3]
  ];
  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Campanha "Fim de Semana na Ilha" <span class="selo-demo">exemplo do briefing</span></h3>' +
    '<p>É o quadro que o cliente desenhou no documento: da notificação até o dinheiro. ' +
    'Marketing medido, não propaganda no escuro.</p></div>' +
    '<div class="cx entra entra-1">' + funil.map(function (f, i) {
      return '<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;' +
        'font-size:13px;margin-bottom:5px"><span>' + f[0] + '</span><b class="num">' + B12.n(f[1]) +
        '</b></div><div class="medidor"><i style="width:' + (f[1]/funil[0][1]*100).toFixed(1) +
        '%;background:' + f[2] + '"></i></div>' +
        (i ? '<div style="font-size:12px;color:var(--gelo-3);margin-top:4px">' +
          (f[1]/funil[i-1][1]*100).toFixed(1).replace('.',',') + '% de quem estava no passo anterior</div>' : '') +
        '</div>'; }).join('') +
    '<div style="display:flex;justify-content:space-between;padding-top:12px;' +
    'border-top:1px solid var(--noite-risco);font-size:18px;font-weight:750">' +
    '<span>Vendeu</span><span style="color:' + C.turq3 + '">' + B12.brl(5580) + '</span></div>' +
    '<p style="font-size:12px;color:var(--gelo-3);margin-top:8px">Custo por reserva: ' +
    B12.brl(0) + ' — a notificação é do próprio app, não é anúncio pago.</p></div>' +
    '<div class="cx entra entra-2"><h3>O que o app consegue saber</h3>' +
    '<div class="rolagem"><table class="tabela" style="margin-top:6px">' +
    [['quantas pessoas abriram o app','sim'],['quantas viram um passeio','sim'],
     ['quantas reservaram','sim'],['qual passeio vende mais','sim'],
     ['qual promoção converte mais','sim'],['quantos turistas voltaram','sim'],
     ['quanto cada cliente gastou','sim']].map(function (x) {
      return '<tr><td>' + x[0] + '</td><td class="n" style="color:' + C.turq3 + '">' + x[1] + '</td></tr>';
    }).join('') + '</table></div></div>' +
    '<div class="cx aviso entra entra-3"><h3>Como o aviso chega hoje — e o que falta</h3>' +
    '<p>O quadro acima é o plano do briefing. Hoje, de verdade, funciona assim:</p>' +
    '<table class="tabela" style="margin-top:10px">' +
      '<tr><td><b>WhatsApp</b><div class="sub-lin">você toca no botão e a conversa abre com o ' +
        'texto pronto</div></td><td class="n" style="color:' + C.turq3 + '">funciona</td></tr>' +
      '<tr><td><b>Aviso dentro do app</b><div class="sub-lin">aparece em Promoções para quem ' +
        'se cadastrou</div></td><td class="n" style="color:' + C.turq3 + '">funciona</td></tr>' +
      '<tr><td><b>WhatsApp automático</b><div class="sub-lin">precisa da API oficial da Meta: ' +
        'um número só para isso e textos aprovados</div></td><td class="n" style="color:' + C.aten + '">falta</td></tr>' +
      '<tr><td><b>E-mail</b><div class="sub-lin">precisa da nuvem e do domínio verificado ' +
        'para enviar</div></td><td class="n" style="color:' + C.aten + '">falta</td></tr>' +
      '<tr><td><b>Notificação no celular</b><div class="sub-lin">precisa da nuvem, e a pessoa ' +
        'tem de ter instalado o app na tela de início</div></td><td class="n" style="color:' + C.aten + '">falta</td></tr>' +
    '</table>' +
    '<p style="margin-top:10px">Os três que faltam dependem da mesma coisa: ligar a nuvem. ' +
    'Enquanto isso, nada sai sozinho — e o app não promete ao cliente o que ainda não faz.</p></div>'
  ));
}

/* ------------------------------------------------------------ INTELIGÊNCIA */
function pIntel(raiz) {
  var anos = B12.histPorAno(), R = B12.HIST_RESUMO;
  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Como está a empresa? <span class="selo-demo selo-real">lê os dados</span></h3>' +
    '<div style="margin-top:10px">' + B12.diagnostico().map(function (f) {
      return '<p style="font-size:13.5px;line-height:1.55;padding:7px 0;border-bottom:' +
        '1px solid var(--noite-risco)">' + f + '</p>'; }).join('') + '</div>' +
    '<p style="font-size:12px;color:var(--gelo-3);margin-top:10px">Este texto é montado por ' +
    'conta, lendo os lançamentos. A versão que escreve em linguagem livre usa inteligência ' +
    'artificial e entra numa fase à parte, com a chave do próprio dono.</p></div>' +
    '<div class="placar entra entra-1">' +
      tile(R.lancamentos,'Lançamentos','n') + tile(R.passageiros,'Passageiros','n') +
      tile(R.receita,'Receita registrada','brl','destaque') +
      tile(R.mesesComRegistro,'Meses com registro','n') +
      tile(R.mesesEmBranco,'Meses em branco','n','alerta') +
      tile(11,'Anos de história','n') +
    '</div>'
  ));
  var g = document.createElement('div'); g.className = 'cx entra entra-2';
  g.innerHTML = '<h3>Receita por ano <span class="selo-demo selo-real">dado real</span></h3>' +
    '<p>Média por mês efetivamente registrado. Comparar o total de cada ano seria mentira: ' +
    '2023 não tem uma linha e outros anos têm um mês só.</p>';
  raiz.appendChild(g);
  grafBarras(g, anos.map(function (a) {
    return { a: a.media, rot: "'" + String(a.ano).slice(2), vazio: a.meses === 0,
             cor: a.ano >= 2024 ? C.turq : '#4E7E96', destaque: a.ano === 2025 };
  }), { altura:180 });
  g.appendChild(bloco('<div class="leg"><span><i style="background:' + C.turq +
    '"></i>anos recentes</span><span><i style="background:#4E7E96"></i>anos antigos</span>' +
    '<span><i style="background:' + C.aten + ';opacity:.35"></i>sem registro</span></div>'));

  /* mesmo mês, ano a ano */
  var mes = +B12.mesAtual().slice(5,7);
  var mm = B12.mesmoMes(mes);
  var h = document.createElement('div'); h.className = 'cx entra entra-3';
  h.innerHTML = '<h3>' + B12.MESNOME[mes-1] + ', ano a ano <span class="selo-demo selo-real">dado real</span></h3>' +
    '<p>A comparação honesta que o cliente pediu: o mesmo mês contra ele mesmo.</p>';
  raiz.appendChild(h);
  if (mm.length) {
    grafBarras(h, mm.map(function (m, i) {
      return { a:m.receita, rot:"'"+String(m.ano).slice(2), destaque: i===mm.length-1 };
    }), { altura:150 });
  } else {
    h.appendChild(bloco('<p style="margin-top:10px">Não há ' + B12.MESNOME[mes-1] +
      ' registrado em nenhum ano da planilha.</p>'));
  }

  /* tabela por ano */
  var t = document.createElement('div'); t.className = 'cx entra entra-4';
  t.innerHTML = '<h3>Os onze anos, em números</h3>' +
    '<div class="rolagem"><table class="tabela" style="margin-top:8px;min-width:430px">' +
    '<tr><th>Ano</th><th style="text-align:right">Meses</th><th style="text-align:right">Passageiros</th>' +
    '<th style="text-align:right">Receita</th><th style="text-align:right">Por mês</th>' +
    '<th style="text-align:right">Por passageiro</th></tr>' +
    anos.map(function (a) {
      if (!a.meses) return '<tr><td>' + a.ano + '</td><td class="n" colspan="5" ' +
        'style="text-align:center;color:' + C.aten + '">sem nenhum registro</td></tr>';
      return '<tr><td>' + a.ano + '</td><td class="n">' + a.meses + '</td>' +
        '<td class="n">' + B12.n(a.pax) + '</td><td class="n">' + B12.brl(a.receita) + '</td>' +
        '<td class="n">' + B12.brl(a.media) + '</td><td class="n">' + B12.brl(a.porPax) + '</td></tr>';
    }).join('') + '</table></div>';
  raiz.appendChild(t);

  raiz.appendChild(bloco(
    '<div class="cx aviso entra entra-5"><h3>O que a planilha revelou</h3>' +
    '<p><b>A planilha parou em julho de 2025</b>, há mais de um ano. 2023 inteiro não existe. ' +
    'E há 902 linhas com valor e sem data, incluindo somas misturadas no meio dos lançamentos. ' +
    'Nada disso impede a importação, mas cada caso precisa de uma regra combinada antes.</p></div>'));
}


/* ============================================================== CLIENTES */
var buscaCli = '', ordemCli = 'gasto';
function pClientes(raiz) {
  var todos = B12.DB.clientes;
  var achados = B12.clientesComResumo(buscaCli, ordemCli);
  var comZap = todos.filter(function (c) { return c.whats; }).length;
  var comOfertas = todos.filter(function (c) { return c.aceitaOfertas; }).length;
  var comInsta = todos.filter(function (c) { return c.instagram; }).length;
  var fid = B12.fidelidade();

  raiz.appendChild(bloco(
    '<div class="placar entra">' +
      tile(todos.length,'Clientes','n','destaque') +
      tile(todos.reduce(function(s,c){return s+(c.gasto||0);},0),'Já gastaram','brl','destaque') +
      tile(todos.reduce(function(s,c){return s+(c.viagens||0);},0),'Viagens','n') +
      tile(comOfertas,'Aceitam ofertas','n') +
      tile(comZap,'Com WhatsApp','n') +
      tile(comInsta,'Com Instagram','n') +
    '</div>'
  ));

  /* quem merece um mimo: as cinco maiores faixas que já autorizaram promoção */
  if (fid.ligada) {
    var topo = B12.clientesComResumo('', 'gasto')
      .filter(function (x) { return x.cliente.aceitaOfertas && x.pontos > 0; }).slice(0, 5);
    var m = bloco(
      '<div class="cx entra entra-1"><div class="cx-topo"><h3>Quem merece um mimo</h3>' +
      '<button class="mini-btn" id="b-fid">Regras</button></div>' +
      '<p style="margin-bottom:10px">Os que mais gastaram <b>e</b> já autorizaram promoção. ' +
      'Cada ' + B12.brl(fid.reaisPorPonto) + ' vale 1 ponto.</p>' +
      (topo.length
        ? '<div class="mimos">' + topo.map(function (x) {
            return '<button type="button" class="mimo" data-mimo="' + x.cliente.id + '">' +
              '<span class="mimo-faixa">' + esc(x.faixa.nome) + '</span>' +
              '<span class="mimo-nome">' + esc(x.cliente.nome) + '</span>' +
              '<span class="mimo-sub">' + B12.brl(x.gasto) + ' · ' + x.pontos + ' pts</span>' +
              '</button>';
          }).join('') + '</div>'
        : '<div class="ajuda">Ninguém ainda: ou não gastaram, ou não autorizaram promoção. ' +
          'O aceite entra no cadastro.</div>') +
      '</div>');
    raiz.appendChild(m);
    m.querySelector('#b-fid').onclick = function () {
      B12.formFidelidade(function () { B12.admDesenhar('clientes'); }); };
    m.querySelectorAll('[data-mimo]').forEach(function (b) {
      b.onclick = function () {
        B12.fichaCliente(b.dataset.mimo, function () { B12.admDesenhar('clientes'); }); };
    });
  }

  var ORDENS = [['gasto','Mais gastaram'],['viagens','Mais viagens'],
                ['novos','Mais recentes'],['nome','A a Z']];
  var b = bloco('<div class="busca">' +
    '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4" stroke-linecap="round"/></svg>' +
    '<input id="q-cli" placeholder="buscar por nome, WhatsApp, e-mail ou pousada" value="' +
    buscaCli.replace(/"/g,'&quot;') + '"></div>' +
    '<div class="abas abas-mini">' + ORDENS.map(function (o) {
      return '<button class="aba' + (ordemCli===o[0]?' on':'') + '" data-ord="' + o[0] + '">' +
        o[1] + '</button>'; }).join('') + '</div>' +
    '<div style="padding:0 12px"><button class="btn pri" style="margin:0" id="b-novo-cli">' +
    '+ Cadastrar cliente</button></div>');
  raiz.appendChild(b);
  var campo = b.querySelector('#q-cli');
  campo.oninput = function () {
    buscaCli = campo.value;
    var pos = campo.selectionStart;
    B12.admDesenhar('clientes');
    var novo = document.getElementById('q-cli');
    if (novo) { novo.focus(); novo.setSelectionRange(pos, pos); }
  };
  b.querySelectorAll('[data-ord]').forEach(function (x) {
    x.onclick = function () { ordemCli = x.dataset.ord; B12.admDesenhar('clientes'); }; });
  b.querySelector('#b-novo-cli').onclick = function () {
    B12.formCliente(null, function () { B12.admDesenhar('clientes'); }); };

  var lista = document.createElement('div'); lista.className = 'lista';
  lista.innerHTML = achados.length ? achados.map(function (x) {
    var c = x.cliente;
    return '<div class="linha toca" data-cli="' + c.id + '">' +
      '<span class="tag">' + (c.nome[0] || '?').toUpperCase() + '</span>' +
      '<div class="d"><b>' + esc(c.nome) +
        (fid.ligada && x.pontos > 0 ? ' <span class="pilula dentro">' + esc(x.faixa.nome) + '</span>' : '') +
        (c.aceitaOfertas ? ' <span class="pilula dentro">ofertas ok</span>' : '') + '</b>' +
      '<small>' + [c.whats ? fmtZap(c.whats) : null, c.email || null,
        c.instagram ? '@' + c.instagram : null, c.cpf ? 'CPF ok' : null].filter(Boolean).join(' · ') +
      (c.pousada ? '<br>' + esc(c.pousada) : '') +
      (c.origem === 'app' ? ' <span class="pilula dentro">pelo app</span>' : '') + '</small></div>' +
      '<div style="text-align:right"><div class="v">' + B12.brl(x.gasto) + '</div>' +
      '<small style="font-size:12px;color:var(--gelo-3)">' + x.viagens +
      (x.viagens === 1 ? ' viagem' : ' viagens') +
      (fid.ligada && x.pontos > 0 ? ' · ' + x.pontos + ' pts' : '') +
      '</small></div></div>';
  }).join('') : '<div class="vazio">' +
    '<svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' +
    '<b>' + (buscaCli ? 'Ninguém com esse nome' : 'Nenhum cliente ainda') + '</b>' +
    '<p>' + (buscaCli ? 'Tente outra busca.' :
      'Cada pessoa que chega vira uma ficha aqui, com contato e histórico de quanto gastou.') + '</p></div>';
  raiz.appendChild(lista);
  lista.querySelectorAll('[data-cli]').forEach(function (li) {
    li.onclick = function () {
      B12.fichaCliente(li.dataset.cli, function () { B12.admDesenhar('clientes'); });
    };
  });
  raiz.appendChild(bloco(
    '<div class="cx nota"><h3>Por que o aceite fica separado</h3>' +
    '<p>WhatsApp e e-mail a B12 usa para operar a viagem, e isso a lei permite sem pedir nada. ' +
    'Mandar promoção é outra coisa: precisa do aceite, e ele fica guardado com data e hora. ' +
    'Mil cadastros com aceite valem mais que cinco mil contatos sem, porque só com os ' +
    'primeiros dá para disparar campanha.</p></div>'));
}
function fmtZap(z) {
  var d = String(z).replace(/\D/g,'');
  if (d.length === 11) return '(' + d.slice(0,2) + ') ' + d.slice(2,7) + '-' + d.slice(7);
  if (d.length === 10) return '(' + d.slice(0,2) + ') ' + d.slice(2,6) + '-' + d.slice(6);
  return z;
}

/* ================================================================= PÁTIO */
function pPatio(raiz) {
  var r = B12.patioResumo(), dentro = B12.patioHoje();
  var sairam = B12.DB.patio.filter(function (v) { return v.saidaReal; }).slice(0, 12);
  var mes = B12.resumoMes(B12.mesAtual());

  raiz.appendChild(bloco(
    '<div class="placar entra">' +
      tile(r.dentro,'Carros no pátio','n','destaque') +
      tile(r.aReceber,'A receber na saída','brl') +
      tile(r.vencendo.length,'Passaram do dia','n', r.vencendo.length ? 'alerta' : '') +
      tile(mes.porCat['Estacionamento']||0,'Recebido no mês','brl','destaque') +
      tile(B12.DB.ajustes.diaria,'Diária','brl') +
      '<div class="pl"><div class="v" style="font-size:13px;line-height:1.3;padding-top:3px">' +
      ((B12.DB.ajustes.patio||{}).regra === '24h' ? 'a cada 24 h' : 'por dia') + '<br>' +
      ((B12.DB.ajustes.patio||{}).cobranca === 'chegada' ? 'cobra na chegada' : 'cobra na saída') +
      '</div><div class="k">Regra (Ajustes)</div></div>' +
    '</div>' +
    '<div style="padding:0 12px"><button class="btn pri" style="margin:0" id="b-carro">' +
    '+ Carro entrando</button></div>'
  ));
  raiz.querySelector('#b-carro').onclick = function () {
    B12.formEntradaPatio(function () { B12.admDesenhar('patio'); }); };

  /* ---- carros que a reserva já anunciou e ainda não entraram ---- */
  var prev = B12.carrosPrevistos();
  if (prev.length) {
    var cxP = bloco('<div class="cx nota"><h3>' + prev.length + ' carro' + (prev.length > 1 ? 's' : '') +
      ' anunciado' + (prev.length > 1 ? 's' : '') + ' na reserva</h3>' +
      '<p>O passageiro informou a placa ao reservar. Quando ele chegar, é um toque.</p>' +
      '<div class="lista" style="margin:12px 0 0">' + prev.map(function (r) {
        return '<div class="linha"><span class="tag">' + r.placa + '</span><div class="d"><b>' + r.nome +
          '</b><small>chega ' + B12.dataBR(r.ida) + (r.volta ? ' · sai ' + B12.dataBR(r.volta) : '') +
          ' · ' + r.estacionamento + ' diária(s) previstas</small></div>' +
          '<button class="mini-btn" data-entra="' + r.id + '">Deu entrada</button></div>';
      }).join('') + '</div></div>');
    raiz.appendChild(cxP);
    cxP.querySelectorAll('[data-entra]').forEach(function (b) {
      b.onclick = function () {
        var e = B12.darEntradaDaReserva(b.dataset.entra);
        if (e.erro) { b.textContent = e.erro; return; }
        B12.admDesenhar('patio');
      };
    });
  }

  if (r.vencendo.length) raiz.appendChild(bloco(
    '<div class="cx aviso"><h3>' + r.vencendo.length + ' carro' +
    (r.vencendo.length>1?'s passaram':' passou') + ' da saída prevista</h3><p>' +
    r.vencendo.map(function(v){ return v.placa + ' · previsto para ' + B12.dataBR(v.saidaPrevista); })
      .join('<br>') + '</p></div>'));

  raiz.appendChild(bloco('<div class="faixa-sec"><div class="tit"><h2>No pátio agora</h2></div></div>'));
  var l1 = document.createElement('div'); l1.className = 'lista';
  l1.innerHTML = dentro.length ? dentro.map(function (v) {
    var c = B12.valorPatio(v), atrasado = v.saidaPrevista && v.saidaPrevista < B12.hoje();
    return '<div class="linha toca" data-sai="' + v.id + '">' +
      '<span class="tag">' + v.placa + '</span>' +
      '<div class="d"><b>' + (v.nome || 'sem nome') +
      (atrasado ? ' <span class="pilula vencendo">passou do dia</span>' :
       ' <span class="pilula dentro">' + c.dias + (c.dias>1?' diárias':' diária') + '</span>') +
      (c.pago ? ' <span class="pilula inv">pago na chegada</span>' : '') + '</b>' +
      '<small>' + [v.modelo, v.cor, v.vaga ? 'vaga ' + v.vaga : null].filter(Boolean).join(' · ') +
      '<br>entrou ' + B12.dataBR(v.entrada) + (v.entradaEm ? ' às ' + B12.horaBR(v.entradaEm) : '') +
      (v.saidaPrevista ? ' · sai ' + B12.dataBR(v.saidaPrevista) : '') + '</small></div>' +
      '<div style="text-align:right"><div class="v">' + B12.brl(c.resta) + '</div>' +
      '<small style="font-size:12px;color:var(--gelo-3)">' + (c.resta ? 'a cobrar · ' : 'quitado · ') +
      'toque para dar saída</small></div></div>';
  }).join('') : '<div class="vazio"><b>Pátio vazio</b>' +
    '<p>Quando um carro entrar, registre a placa aqui e o app cobra sozinho na saída.</p></div>';
  raiz.appendChild(l1);
  l1.querySelectorAll('[data-sai]').forEach(function (li) {
    li.onclick = function () {
      B12.confirmarSaidaPatio(li.dataset.sai, function () { B12.admDesenhar('patio'); }); };
  });

  if (sairam.length) {
    raiz.appendChild(bloco('<div class="faixa-sec"><div class="tit"><h2>Saíram</h2></div></div>'));
    var l2 = document.createElement('div'); l2.className = 'lista';
    l2.innerHTML = sairam.map(function (v) {
      return '<div class="linha"><span class="tag">' + v.placa + '</span>' +
        '<div class="d"><b>' + (v.nome || 'sem nome') + '</b><small>' +
        B12.dataBR(v.entrada) + ' a ' + B12.dataBR(v.saidaReal) + '</small></div>' +
        '<span class="v ent">' + B12.brl(v.valorPago) + '</span></div>';
    }).join('');
    raiz.appendChild(l2);
  }
}

/* ============================================================ MANUTENÇÃO */
function pManut(raiz) {
  var M = B12.DB.manutencoes, r = B12.resumoManutencao(), inv = B12.resumoInvestimento();
  raiz.appendChild(bloco(
    '<div class="placar entra">' +
      tile(r.total,'Gasto em manutenção','brl') +
      tile(r.investimento||0,'Investimento','brl','destaque') +
      tile(r.corretiva||0,'Corretiva','brl') +
      tile(r.preventiva||0,'Preventiva','brl') +
      tile(M.length,'Registros','n') +
      tile(inv.total,'Total investido','brl','destaque') +
    '</div>' +
    '<div style="padding:0 12px"><button class="btn pri" style="margin:0" id="b-manut">' +
    '+ Registrar manutenção</button></div>'
  ));
  raiz.querySelector('#b-manut').onclick = function () {
    B12.formManutencao(function () { B12.admDesenhar('manut'); }); };

  if (r.proxima) raiz.appendChild(bloco(
    '<div class="cx aviso"><h3>Próxima revisão em ' + B12.dataBR(r.proxima) + '</h3>' +
    '<p>Já entrou nas contas a pagar. O app avisa quando estiver perto.</p></div>'));

  raiz.appendChild(bloco(
    '<div class="cx nota"><h3>Por que separar investimento de manutenção</h3>' +
    '<p>Trocar óleo é custo de operar: sai do lucro do mês. Comprar um motor, um toldo ou um ' +
    'GPS é investimento: fica no barco e não deveria derrubar o resultado daquele mês. ' +
    'Por isso cada lançamento aqui escolhe um dos dois: o que é conserto pesa no mês, ' +
    'o que é investimento fica no barco.</p></div>'));

  raiz.appendChild(bloco('<div class="faixa-sec"><div class="tit"><h2>Histórico</h2></div></div>'));
  var l = document.createElement('div'); l.className = 'lista';
  l.innerHTML = M.length ? M.map(function (m) {
    return '<div class="linha"><span class="tag">' + B12.dataBR(m.data).slice(0,5) + '</span>' +
      '<div class="d"><b>' + m.descricao +
      (m.tipo === 'investimento' ? ' <span class="pilula inv">investimento</span>' : '') + '</b>' +
      '<small>' + [m.pecas, m.fornecedor, m.horasMotor ? m.horasMotor + 'h de motor' : null]
        .filter(Boolean).join(' · ') + '</small></div>' +
      '<span class="v sai">' + B12.brl(m.valor) + '</span></div>';
  }).join('') : '<div class="vazio"><b>Nenhuma manutenção registrada</b>' +
    '<p>Cada conserto, revisão ou equipamento novo entra aqui e vira saída no financeiro sozinho.</p></div>';
  raiz.appendChild(l);

}


/* ================================================================= GESTÃO */
function pGestao(raiz) {
  var pe = B12.pontoEquilibrio();
  var marg = B12.margemPorServico();
  var cpp = B12.custoPorPassageiro();
  var ano = +B12.mesAtual().slice(0,4);
  var sem = B12.porDiaDaSemana();

  /* ---------- 1. ponto de equilíbrio: o número que mais muda decisão ---------- */
  var falta = Math.max(0, pe.receitaNecessaria - pe.receitaAtual);
  var paxFalta = pe.ticketMedio ? Math.ceil(falta / pe.ticketMedio) : 0;
  raiz.appendChild(bloco(
    '<div class="cx ' + (pe.coberto ? 'bom' : 'aviso') + ' entra">' +
    '<h3>' + (pe.coberto
      ? 'Este mês já pagou as contas fixas'
      : 'Faltam ' + B12.n(paxFalta) + ' passageiros para pagar as contas do mês') + '</h3>' +
    '<p>' + (pe.coberto
      ? 'Tudo o que entrar de agora em diante é lucro, tirando combustível e taxa.'
      : 'Suas contas fixas somam ' + B12.brl(pe.fixosMensais) + ' por mês. Com o ticket de ' +
        B12.brl(pe.ticketMedio) + ' por passageiro, e descontando combustível e maquininha, ' +
        'você precisa faturar ' + B12.brl(pe.receitaNecessaria) + ' só para empatar.') + '</p>' +
    '<div class="medidor' + (pe.coberto ? '' : ' aviso') + '" style="margin-top:12px">' +
    '<i style="width:' + Math.min(100, pe.receitaAtual / (pe.receitaNecessaria||1) * 100).toFixed(1) +
    '%"></i></div>' +
    '<div style="display:flex;justify-content:space-between;font-size:12px;margin-top:6px;' +
    'color:var(--gelo-3)"><span>' + B12.brl(pe.receitaAtual) + ' faturado</span>' +
    '<span>empata em ' + B12.brl(pe.receitaNecessaria) + '</span></div></div>' +
    '<div class="grade2 entra entra-1">' +
      mini('Contas fixas por mês', B12.brl(pe.fixosMensais), 'salário, aluguel, DAS, contador…') +
      mini('Ticket por passageiro', B12.brl(pe.ticketMedio), 'média do mês') +
      mini('Cada real que entra', (pe.margemContribuicao*100).toFixed(0) + '%',
        'sobra depois de combustível e taxa') +
      mini('Passageiros para empatar', B12.n(pe.passageirosNecessarios),
        'hoje: ' + B12.n(pe.passageirosAtuais)) +
    '</div>'
  ));

  /* ---------- 2. margem por serviço: onde está o lucro, não a receita ---------- */
  var g = document.createElement('div'); g.className = 'cx entra entra-2';
  g.innerHTML = '<h3>Onde está o lucro, não a receita</h3>' +
    '<p>Receita alta com margem baixa engana. Aqui o combustível e a manutenção são ' +
    'rateados entre travessia e passeio, que são os que consomem barco.</p>';
  raiz.appendChild(g);
  if (marg.length) {
    grafBarras(g, marg.map(function (m) {
      return { a:m.lucro, b:m.custo, rot:m.nome.slice(0,7), destaque:false };
    }), { altura:160 });
    g.appendChild(bloco('<div class="leg"><span><i style="background:' + C.turq +
      '"></i>o que sobra</span><span><i style="background:' + C.azul + '"></i>o que custa</span></div>' +
      '<div class="rolagem"><table class="tabela" style="margin-top:12px">' +
      '<tr><th>Serviço</th><th style="text-align:right">Receita</th>' +
      '<th style="text-align:right">Sobra</th><th style="text-align:right">Margem</th></tr>' +
      marg.map(function (m) {
        return '<tr><td>' + m.nome + '</td><td class="n">' + B12.brl(m.receita) + '</td>' +
          '<td class="n" style="color:' + (m.lucro>0?C.turq3:C.ruim) + '">' + B12.brl(m.lucro) + '</td>' +
          '<td class="n">' + (m.margem*100).toFixed(0) + '%</td></tr>'; }).join('') +
      '</table></div>'));
  }

  /* ---------- 3. custo de combustível por passageiro ----------
     12/11/2026 — o Dhalsin mandou tirar do app os históricos de combustível
     e de gasto com a lancha: "pra não craudear". O número do MÊS fica, porque
     é decisão de hoje; a tabela de onze anos de abastecimento saiu. */
  raiz.appendChild(bloco(
    '<div class="grade2 entra entra-3">' +
      mini('Combustível por passageiro', B12.brl(Math.round(cpp.mes)), 'neste mês') +
      mini('Quanto sobra de cada real', (pe.margemContribuicao*100).toFixed(0) + '%',
        'depois do custo que varia') +
    '</div>' +
    '<div class="cx entra entra-3"><h3>Por que este número importa</h3>' +
    '<p>É o único custo que cresce a cada passageiro. Se ele subir e o preço não, ' +
    'a margem some sem ninguém perceber.</p></div>'
  ));

  /* ---------- 4. acumulado do ano contra o ano anterior ---------- */
  var a = document.createElement('div'); a.className = 'cx entra entra-4';
  a.innerHTML = '<h3>' + ano + ' contra ' + (ano-1) +
    ' <span class="selo-demo selo-real">dado real</span></h3>' +
    '<p>Acumulado mês a mês, dos dois anos, pela planilha. Onde um ano não tem registro, ' +
    'a linha para: não inventamos zero.</p>';
  raiz.appendChild(a);
  var acum = B12.acumuladoAno(2025);   /* último ano com dado real na planilha */
  var pontos = acum.filter(function (x) { return x.atual.meses || x.anterior.meses; })
    .map(function (x) { return { v: x.atual.total, rot: B12.MESNOME[x.mes-1],
      marca: x.mes === 7 }; });
  if (pontos.length > 1) {
    grafLinha(a, pontos, { altura:160 });
    var t2025 = acum[6].atual.total, t2024 = acum[6].anterior.total;
    a.appendChild(bloco('<div class="rolagem"><table class="tabela" style="margin-top:10px">' +
      '<tr><td>Acumulado até julho de 2025</td><td class="n">' + B12.brl(t2025) + '</td></tr>' +
      '<tr><td>Mesmo período de 2024</td><td class="n">' + B12.brl(t2024) + '</td></tr>' +
      '<tr><td style="font-weight:750">Diferença</td><td class="n" style="color:' +
      (t2025>=t2024?C.turq3:C.ruim) + '">' + (t2024 ? B12.pct((t2025-t2024)/t2024) : '—') +
      '</td></tr></table></div>'));
  }

  /* ---------- 5. dia da semana ---------- */
  var d = document.createElement('div'); d.className = 'cx entra entra-5';
  d.innerHTML = '<h3>Que dia da semana rende mais</h3>' +
    '<p>Serve para escolher quando abrir mais horário e quando mandar promoção.</p>';
  raiz.appendChild(d);
  var ordem = [1,2,3,4,5,6,0];   /* segunda a domingo */
  grafBarras(d, ordem.map(function (i) {
    var x = sem[i];
    return { a:x.total, rot:x.dia.slice(0,3),
      cor: (i===0||i===6||i===5) ? C.turq : '#4E7E96' };
  }), { altura:150 });
  d.appendChild(bloco('<div class="leg"><span><i style="background:' + C.turq +
    '"></i>fim de semana</span><span><i style="background:#4E7E96"></i>meio de semana</span></div>'));

  /* ---------- 6. investimento acumulado ---------- */
  var inv = B12.resumoInvestimento();
  raiz.appendChild(bloco(
    '<div class="cx entra entra-6"><h3>Investido na embarcação</h3>' +
    '<p>Separado do custo de operar. É o quanto já foi posto no barco em motor, equipamento ' +
    'e melhoria — dinheiro que ficou, não que sumiu.</p>' +
    '<div style="font-size:30px;font-weight:750;margin-top:10px;color:var(--turq-300)">' +
    B12.brl(inv.total) + '</div>' +
    (inv.itens.length ? '<div class="rolagem"><table class="tabela" style="margin-top:10px">' +
      inv.itens.slice(0,8).map(function (l) {
        return '<tr><td>' + l.desc + '</td><td class="n">' + B12.brl(l.valor) + '</td></tr>';
      }).join('') + '</table></div>'
      : '<p style="margin-top:8px">Nada marcado como investimento ainda. Ao lançar uma saída, ' +
        'marque a caixinha "é investimento" quando for motor, toldo, GPS ou reforma.</p>') +
    '</div>'
  ));
}


/* ================================================================ ESCALA */
var diaEscala = null;
/* =============================================================== O SININHO
   24/11/2026. Ele testou o push, chegou no celular, tocou na notificação, o
   app abriu — e o texto não estava em lugar nenhum. Perguntou: "será que vai
   lá no sininho? Manda para onde?".

   Ia para a bandeja do sistema e só. Dispensou, acabou. Agora o service
   worker grava cada aviso antes de mostrar (sw.js), e esta é a caixa onde
   ele lê tudo de novo — inclusive o que chegou com o celular no bolso.

   É POR APARELHO, e isso precisa estar escrito na tela: o aviso chegou NESTE
   celular. O que chegou no tablet do balcão está no sininho do tablet. */
B12.folhaSino = function () {
  B12.avRecebidos().then(function (lista) {
    var corpo = lista.length
      ? '<div class="sino-lista">' + lista.map(function (a) {
          var d = new Date(a.em);
          var quando = B12.dataBR(a.em.slice(0, 10)) + ' · ' +
            String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
          return '<div class="sino-item' + (a.lido ? '' : ' novo') + '">' +
            '<div class="sino-topo"><b>' + esc(a.titulo) + '</b><span>' + quando + '</span></div>' +
            '<p>' + esc(a.texto).replace(/\n/g, '<br>') + '</p></div>';
        }).join('') + '</div>'
      : '<div class="ajuda" style="text-align:center;padding:26px 14px">' +
        'Nenhum aviso chegou neste aparelho ainda.</div>';

    B12.folha({
      titulo: 'Avisos', sub: 'o que chegou neste aparelho',
      corpo: corpo +
        '<div class="ajuda" style="margin-top:14px">Esta caixa é <b>deste aparelho</b>. ' +
        'O que chegou no tablet do balcão fica no sininho do tablet — o aviso vai para ' +
        'o celular, não para a conta.</div>' +
        (lista.length
          ? '<button type="button" class="btn sec" id="sino-limpar" style="margin-top:12px">' +
            'Apagar todos</button>' : ''),
      acao: 'Fechar',
      aoAbrir: function (form) {
        var b = form.querySelector('#sino-limpar');
        if (b) b.onclick = function () {
          B12.avApagarTudo().then(function () {
            B12.fecharFolha(); B12.sinoContar(); B12.aviso('Caixa de avisos limpa.', 'bom');
          });
        };
      },
      aoSalvar: function () { return { ok: true }; },
      depois: function () { B12.avMarcarLidos().then(B12.sinoContar); }
    });
  });
};

/* o número vermelho em cima do sino */
B12.sinoContar = function () {
  var i = document.getElementById('sino-conta');
  if (!i || !B12.avNaoLidos) return;
  B12.avNaoLidos().then(function (n) {
    i.hidden = !n;
    i.textContent = n > 9 ? '9+' : String(n);
  });
};

/* ------------------------------------------------- QUEM VOLTA AMANHÃ
   24/11/2026. Ele mandou o texto que a B12 já manda à mão no WhatsApp, e
   perguntou: "onde o Dhalsin faz isso? Na tela HOJE?".

   Aqui. É o recado que sai 24 h antes do retorno, para quem está na Ilha, e
   a tela Hoje é onde ele está quando lembra disso. Cada pessoa tem os dois
   caminhos lado a lado — WhatsApp e aviso no app — e some da lista de
   pendentes quando ele manda, para não avisar duas vezes nem esquecer
   ninguém.

   Os HORÁRIOS do recado não estão escritos aqui: saem da grade de retorno de
   amanhã, que ele monta na véspera. Mudou a grade, mudou o recado. */
var vaAbertos = {};
function blocoVoltamAmanha(raiz, amanha, quando) {
  amanha = amanha || B12.diaMais(B12.hoje(), 1);
  quando = quando || 'amanhã';
  var gente = B12.voltamAmanha(amanha);
  if (!gente.length) return;
  var rec = B12.recadoDeVolta(amanha);
  var faltam = gente.filter(function (p) { return !p.avisadoEm; });

  var b = bloco(
    '<div class="cx ' + (rec.semGrade ? 'aviso' : 'nota') + ' entra entra-2">' +
    '<div class="cx-topo"><h3>Voltam ' + quando + '</h3>' +
    '<button class="mini-btn" data-va="horarios">' + (rec.semGrade ? 'Montar horários' : 'Mudar horários') + '</button></div>' +
    (rec.semGrade
      ? '<p><b>Os horários de retorno de ' + quando + ' ainda não foram montados.</b> ' +
        'Monte antes de mandar o recado — senão ele vai sem os horários, que é a ' +
        'parte que a pessoa precisa.</p>'
      : '<p>' + gente.length + (gente.length === 1 ? ' pessoa volta' : ' pessoas voltam') +
        ' ' + quando + ' · lancha saindo da Ilha às <b>' + rec.horas.join('</b>, às <b>') + '</b>.' +
        (faltam.length ? ' Faltam avisar <b>' + faltam.length + '</b>.' : ' Todas avisadas.') + '</p>') +
    /* 24/11/2026: medido com 33 pessoas voltando no mesmo dia — a lista
       virava uma parede e empurrava o resto da tela para fora. Mostra as
       primeiras e abre o resto quando ele pedir. */
    '<div class="va-lista">' + gente.slice(0, vaAbertos[amanha] ? gente.length : 8).map(function (p) {
      return '<div class="va-linha' + (p.avisadoEm ? ' feito' : '') + '">' +
        '<button type="button" class="va-nome" data-va-ficha="' + esc(p.clienteId) + '">' +
          '<b>' + esc(p.nome) + '</b>' +
          '<small>' + p.pax + (p.pax > 1 ? ' pessoas' : ' pessoa') +
          (p.cod ? ' · ' + esc(p.cod) : '') +
          (p.placa ? ' · carro ' + esc(p.placa) : '') +
          (p.avisadoEm ? ' · avisado' : '') + '</small>' +
        '</button>' +
        '<div class="va-bts">' +
        (p.whats ? '<button type="button" class="mini-btn" data-va-zap="' + esc(p.id) + '">WhatsApp</button>' : '') +
        (p.clienteId ? '<button type="button" class="mini-btn" data-va-push="' + esc(p.id) + '">Notificar</button>' : '') +
        '</div></div>';
    }).join('') + '</div>' +
    (gente.length > 8 && !vaAbertos[amanha]
      ? '<button type="button" class="btn sec" data-va="mais" style="margin-top:9px">Ver as outras ' +
        (gente.length - 8) + '</button>'
      : '') +
    /* 24/11/2026, e esta é a correção dele depois que eu presumi demais:

         "as voltas são compartilhadas UMA VEZ OU OUTRA. Outras vezes é volta
          de 2 ou 3 pessoas que já foi combinado. Nada é muito fixo, é sempre
          muito maleável."

       Eu tinha posto o GRUPO como botão grande e verde — ou seja, como O
       caminho. Não é: é UM caminho, para o dia em que a volta é dividida.
       Nos outros dias são duas ou três pessoas, e aí o caminho é o botão de
       WhatsApp na linha de cada uma, que já está logo acima.

       Agora os três têm o mesmo peso e ele escolhe conforme o dia. Nenhum
       deles é o padrão, porque não existe padrão. */
    /* 24/11/2026. Ele perguntou se a mensagem padrão existia — existia, e o
       caminho inteiro também. O problema era o NOME: "Escolher quem" fala do
       mecanismo, não do que acontece. Quem está no balcão procura a AÇÃO.

       Agora o botão diz quantos faltam e o que vai fazer. Quando não falta
       ninguém, ele some e sobra o resto: já está feito, não precisa de
       botão pedindo para refazer. */
    '<div class="va-acoes' + (faltam.length ? '' : ' va-acoes-2') + '">' +
    (faltam.length
      ? '<button type="button" class="btn sec" style="margin:0" data-va="varios">' +
        'Avisar ' + (faltam.length === gente.length ? 'os ' + faltam.length
                     : 'os ' + faltam.length + ' que faltam') + '</button>'
      : '') +
    '<button type="button" class="btn sec" style="margin:0" data-va="grupo">Num grupo</button>' +
    '<button type="button" class="btn sec" style="margin:0" data-va="ver">Ver o recado</button>' +
    '</div></div>');

  b.querySelector('[data-va=grupo]').onclick = function () {
    if (rec.semGrade) return B12.aviso('Monte os horários de retorno antes — o recado ' +
      'vai sem a parte que a pessoa precisa.', 'aviso');
    /* o recado do retorno já nasce sem nome de ninguém: serve de grupo */
    B12.abrirWhats('', rec.texto);
    gente.forEach(function (p) { B12.marcarAvisoVolta(p.id); });
    B12.admDesenhar('hoje');
  };

  var bVar = b.querySelector('[data-va=varios]');
  if (bVar) bVar.onclick = function () {
    B12.formMandarPara(
      { id: '__retorno', nome: 'Recado do retorno de ' + quando,
        quando: rec.semGrade ? 'FALTA MONTAR OS HORÁRIOS' : 'horários: ' + rec.horas.join(' · '),
        texto: rec.texto },
      { dia: amanha, quando: quando,
        /* o que foi mandado risca da lista de pendentes */
        aoMandar: function (quem) {
          (quem || []).forEach(function (q) {
            var p = gente.filter(function (x) { return x.clienteId === q.clienteId ||
                                                       x.nome === q.nome; })[0];
            if (p) B12.marcarAvisoVolta(p.id);
          });
          B12.admDesenhar('hoje');
        } });
  };

  var bMais = b.querySelector('[data-va=mais]');
  if (bMais) bMais.onclick = function () { vaAbertos[amanha] = true; B12.admDesenhar('hoje'); };

  function acha(id) { return gente.filter(function (x) { return x.id === id; })[0]; }

  b.querySelector('[data-va=horarios]').onclick = function () {
    B12.formHorariosDia(amanha, function () { B12.admDesenhar('hoje'); });
  };
  b.querySelector('[data-va=ver]').onclick = function () {
    B12.folha({ titulo: 'Recado do retorno', sub: 'o padrão da B12, com os horários de ' + quando,
      corpo: '<div class="balao">' + esc(rec.texto).replace(/\n/g, '<br>') + '</div>' +
        '<div class="ajuda" style="margin-top:12px">Os horários saem da grade de retorno de ' +
        quando + '. Para mudar o texto fixo, é em <b>Ajustes do proprietário</b>; para mudar os ' +
        'horários, em <b>Horário de travessia</b>.</div>',
      acao: 'Copiar o recado',
      aoSalvar: function () { B12.copiar(rec.texto); return { ok: true }; },
      depois: function () { B12.aviso('Copiado. Cole no WhatsApp.', 'bom'); } });
  };
  b.querySelectorAll('[data-va-ficha]').forEach(function (x) {
    x.onclick = function () {
      if (!x.dataset.vaFicha) return B12.aviso('Essa reserva não tem ficha de cliente ligada.', 'aviso');
      B12.fichaCliente(x.dataset.vaFicha, function () { B12.admDesenhar('hoje'); });
    };
  });
  b.querySelectorAll('[data-va-zap]').forEach(function (x) {
    x.onclick = function () {
      var p = acha(x.dataset.vaZap); if (!p) return;
      B12.abrirWhats(p.whats, B12.preencherMensagem(
        'Oi, {nome}! ' + rec.texto, { nome: p.nome, cod: p.cod, data: amanha, hora: p.horaVolta }));
      B12.marcarAvisoVolta(p.id);
      B12.admDesenhar('hoje');
    };
  });
  b.querySelectorAll('[data-va-push]').forEach(function (x) {
    x.onclick = function () {
      var p = acha(x.dataset.vaPush); if (!p) return;
      var cli = B12.DB.clientes.filter(function (y) { return y.id === p.clienteId; })[0];
      if (!cli) return B12.aviso('Essa reserva não tem ficha de cliente ligada.', 'aviso');
      B12.formAvisarPessoa(cli, { volta: amanha, cod: p.cod });
    };
  });
  raiz.appendChild(b);
}

/* --------------------------------------------------------- HORÁRIOS DO DIA
   A ida sai do trapiche da B12; a volta é a lancha indo buscar na Ilha. Os
   dois o Dhalsin monta na véspera. Este bloco é o lugar disso, e aparece em
   Horários e em Hoje — porque é ali que ele está quando lembra. */
function blocoHorarios(dia) {
  var idas = B12.saidasDoDia(dia, 'ida'), voltas = B12.saidasDoDia(dia, 'volta');
  var d = B12.naIlha(dia) || {};
  var voltam = (d.voltam || []).reduce(function (t, p) { return t + (p.pessoas || 1); }, 0);
  var hoje = B12.hoje();
  var quando = dia === hoje ? 'hoje' : dia === B12.diaMais(hoje, 1) ? 'amanhã' : B12.dataBR(dia);
  /* 24/11/2026, "eliminar horário de ida": a ida é livre — a lancha sai
     quando tem gente, e ele não monta grade para isso. O que ele monta na
     véspera, olhando quem está na Ilha e como está o mar, é o RETORNO. A
     tira de idas saiu daqui e das outras telas de horário; as saídas de ida
     que já existem continuam no banco e nos relatórios. */
  var falta = !voltas.length;

  function tira(lista, rotulo) {
    return '<div style="margin-top:10px"><div class="sub-lin" style="margin-bottom:6px">' + rotulo + '</div>' +
      (lista.length
        ? '<div class="horas">' + lista.map(function (s) {
            return '<span class="hchip on">' + s.hora +
              (s.ocupadas ? ' · ' + s.ocupadas : '') + '</span>'; }).join('') + '</div>'
        : '<div class="ajuda" style="margin:0">nenhum horário aberto</div>') + '</div>';
  }

  var b = bloco(
    '<div class="cx ' + (falta ? 'aviso' : 'nota') + ' entra entra-2">' +
    '<div class="cx-topo"><h3>Horários · ' + quando + '</h3>' +
    '<button class="mini-btn" data-horarios="' + dia + '">' + (falta ? 'Montar' : 'Mudar') + '</button></div>' +
    (falta
      ? '<p>Falta montar os retornos de ' + quando +
        '. Enquanto não montar, o passageiro vê no app que os horários ainda não abriram.</p>'
      : '<p>' + voltas.length + (voltas.length === 1 ? ' retorno' : ' retornos') +
        (voltam ? ' · ' + voltam + (voltam > 1 ? ' pessoas voltam' : ' pessoa volta') : '') + '.</p>') +
    tira(voltas, 'Retornos — buscar na Ilha') +
    '</div>');
  b.querySelectorAll('[data-horarios]').forEach(function (x) {
    x.onclick = function () {
      B12.formHorariosDia(x.dataset.horarios, function () { B12.admDesenhar(); });
    };
  });
  return b;
}
/* o nome antigo continua valendo em quem já chamava */
function blocoBuscas(dia) { return blocoHorarios(dia); }

/* ------------------------------------------------------------- LEMBRETES
   O que o Dhalsin precisa fazer hoje, em cima da tela, cada linha com o
   botão que resolve. É o aviso que o app consegue dar sem nuvem: aparece
   quando ele abre. */
/* --------------------------------------------------- AVISOS NO CELULAR
   O cartão que liga o empurrão. Diz a verdade sobre o que falta em vez de
   mostrar um botão que não funciona. */
/* ------------------------------------------------------------ A NUVEM
   O cartão que liga o banco. É o que destrava sincronia e aviso no celular. */
function blocoNuvem(raiz) {
  if (!B12.nuvLogado) return;
  var eu = B12.nuvQuem && B12.nuvQuem();
  var b;
  if (eu && eu.expirado) {
    /* 13/11/2026: este cartão dizia "Ligado como ..." lendo o nome guardado,
       sem olhar a validade — enquanto a aba Notificações, que confere o prazo,
       dizia "faça o login primeiro". Agora os dois leem a mesma verdade. */
    b = bloco('<div class="cx aviso entra entra-2">' +
      '<div class="cx-topo"><h3>A sessão da nuvem venceu</h3>' +
      '<button class="mini-btn" id="b-nv">Entrar de novo</button></div>' +
      '<p>Você estava ligado como <b>' + esc(eu.email) + '</b>. ' +
      (eu.podeRenovar
        ? 'O app está tentando religar sozinho; se não voltar em alguns segundos, entre de novo.'
        : 'Entre de novo para a sincronia e o aviso no celular voltarem.') +
      '</p></div>');
  } else if (eu) {
    b = bloco('<div class="cx nota entra entra-2">' +
      '<div class="cx-topo"><h3>Nuvem</h3>' +
      '<button class="mini-btn" id="b-nv">Gerenciar</button></div>' +
      '<p>Ligado como <b>' + esc(eu.email) + '</b> · ' + esc(eu.papel) + '. ' +
      'O que você mexer aqui aparece no outro aparelho.</p></div>');
  } else {
    b = bloco('<div class="cx aviso entra entra-2">' +
      '<div class="cx-topo"><h3>Ligue a nuvem</h3>' +
      '<button class="mini-btn" id="b-nv">Entrar</button></div>' +
      '<p>Sem ela, o celular e o computador são cadernos separados, e o aviso no ' +
      'celular não chega. O banco da B12 já está pronto esperando.</p></div>');
  }
  b.querySelector('#b-nv').onclick = function () {
    B12.formNuvemEntrar(function (r) {
      if (r && r.ok) B12.aviso('Nuvem ligada como ' + r.papel + '.', 'bom');
      B12.admDesenhar();
    });
  };
  raiz.appendChild(b);
}

function blocoAvisos(raiz) {
  if (!B12.avEstado) return;
  var e = B12.avEstado();

  function cartao(classe, titulo, texto, botao) {
    return '<div class="cx ' + classe + ' entra entra-3">' +
      '<div class="cx-topo"><h3>' + titulo + '</h3>' +
      (e.ligado ? '<span class="pilula dentro">ligado</span>' : '') + '</div>' +
      '<p>' + texto + '</p>' + (botao || '') + '</div>';
  }

  var b;
  if (e.ligado) {
    b = bloco(cartao('nota', 'Avisos no celular',
      'Este aparelho recebe aviso da B12 mesmo com o app fechado: horário que falta montar, ' +
      'gente na Ilha sem volta, pedido novo.',
      '<div class="grade2" style="margin:12px 0 0">' +
      '<button type="button" class="btn pri" id="b-av-teste" style="margin:0">Mandar um teste</button>' +
      '<button type="button" class="btn sec" id="b-av-ver" style="margin:0">Ver o que falta agora</button>' +
      '</div>' +
      '<button type="button" class="btn sec" id="b-av-off" style="margin-top:9px">' +
      'Parar de receber neste aparelho</button>'));
    b.querySelector('#b-av-teste').onclick = function () {
      var bt = b.querySelector('#b-av-teste');
      var solta = B12.ocupar(bt, 'Mandando…');
      B12.avTestar().then(function (r) {
        solta();
        if (r.erro) return B12.aviso(r.erro, 'ruim');
        B12.aviso(r.mandados
          ? 'Mandei para ' + r.mandados + (r.mandados > 1 ? ' aparelhos' : ' aparelho') +
            '. Se o app estiver aberto, minimize para ver o aviso chegar.'
          : 'Nenhum aparelho inscrito ainda.', r.mandados ? 'bom' : 'ruim');
      });
    };
    b.querySelector('#b-av-ver').onclick = function () {
      var bt = b.querySelector('#b-av-ver');
      var solta = B12.ocupar(bt, 'Olhando o dia…');
      B12.avVarrer().then(function (r) {
        solta();
        if (r.erro) return B12.aviso(r.erro, 'ruim');
        B12.aviso(r.nada || !r.avisos
          ? 'Nada pendente. Nenhum aviso precisou sair.'
          : r.avisos + (r.avisos > 1 ? ' avisos mandados' : ' aviso mandado') +
            ' para ' + r.mandados + (r.mandados > 1 ? ' aparelhos' : ' aparelho') + '.', 'bom');
      });
    };
    b.querySelector('#b-av-off').onclick = function () {
      B12.ocupar(b.querySelector('#b-av-off'), 'Desligando…');
      B12.avDesligar().then(function () {
        B12.aviso('Este aparelho não recebe mais aviso.', 'bom');
        B12.admDesenhar();
      });
    };
  } else if (e.pode) {
    b = bloco(cartao('aviso', 'Ligue os avisos no celular',
      'Com isto ligado, o seu celular apita quando faltar montar horário, quando alguém ' +
      'ficar na Ilha sem volta marcada e quando chegar pedido novo — sem você abrir o app.',
      '<button type="button" class="btn pri" id="b-av-on" style="margin-top:12px">' +
      'Quero receber avisos</button>'));
    b.querySelector('#b-av-on').onclick = function () {
      B12.ocupar(b.querySelector('#b-av-on'), 'Pedindo permissão…');
      B12.avLigar().then(function (r) {
        if (r.erro) { B12.aviso(r.erro, 'ruim'); B12.admDesenhar(); return; }
        B12.aviso('Pronto. Este aparelho vai receber os avisos da B12.', 'bom');
        B12.admDesenhar();
      });
    };
  } else if (e.precisaInstalar) {
    b = bloco(cartao('nota', 'Avisos no celular',
      'No iPhone o aviso só funciona com o app instalado na tela de início. ' +
      'Toque em Compartilhar, depois em "Adicionar à Tela de Início", abra por lá e volte aqui.'));
  } else if (e.semLogin) {
    b = bloco(cartao('nota', 'Avisos no celular',
      'O banco dos avisos já existe e já está trancado. O que falta é o <b>login da nuvem</b>: ' +
      'sem ele, o banco só aceita a inscrição de quem viaja, não a sua. É o próximo passo, ' +
      'e é o mesmo login que vai sincronizar o app entre o seu celular e o computador.'));
  } else if (e.semNuvem) {
    b = bloco(cartao('nota', 'Avisos no celular',
      'Falta ligar a nuvem. O banco da B12 já existe; o que falta é o app passar a ' +
      'usá-lo. Enquanto isso, os lembretes aparecem aqui quando você abre o app.'));
  } else {
    b = bloco(cartao('nota', 'Avisos no celular', esc(e.motivo)));
  }
  raiz.appendChild(b);
}

function blocoLembretes(raiz) {
  var hoje = B12.hoje(), amanha = B12.diaMais(hoje, 1);
  var itens = [];

  function add(urgente, texto, rotulo, acao) {
    itens.push({ urgente: urgente, texto: texto, rotulo: rotulo, acao: acao });
  }

  /* 1. os horários da véspera — é a rotina dele */
  [[amanha, 'amanhã'], [hoje, 'hoje']].forEach(function (par) {
    var dia = par[0], nome = par[1];
    if (B12.saidasDoDia(dia, 'volta').length) return;
    add(dia === hoje, 'Faltam os horários de retorno de ' + nome,
      'Montar', function () { B12.formHorariosDia(dia, function () { B12.admDesenhar(); }); });
  });

  /* 2. quem está na Ilha sem volta marcada */
  var d = B12.naIlha(hoje) || {};
  if ((d.semVolta || []).length) {
    add(true, d.semVolta.length + (d.semVolta.length > 1 ? ' pessoas estão' : ' pessoa está') +
      ' na Ilha sem horário de volta', 'Ver', function () { B12.admDesenhar('volta'); });
  }

  /* 3. quem chega e quem volta hoje */
  var chegam = (d.chegam || []).reduce(function (t, p) { return t + (p.pessoas || 1); }, 0);
  var voltam = (d.voltam || []).reduce(function (t, p) { return t + (p.pessoas || 1); }, 0);
  if (chegam) add(false, chegam + (chegam > 1 ? ' pessoas chegam' : ' pessoa chega') + ' hoje',
    'Ver', function () { B12.admDesenhar('volta'); });
  if (voltam) add(false, voltam + (voltam > 1 ? ' pessoas voltam' : ' pessoa volta') + ' hoje',
    'Ver', function () { B12.admDesenhar('volta'); });

  /* 4. pedidos esperando confirmação */
  var novos = B12.pedidosNovos();
  if (novos.length) add(true, novos.length + ' pedido' + (novos.length > 1 ? 's' : '') +
    ' de reserva esperando você confirmar', 'Confirmar',
    function () { B12.admDesenhar('escala'); });

  /* 5. contas vencidas */
  var venc = B12.contasVencidas();
  if (venc.length) add(true, venc.length + ' conta' + (venc.length > 1 ? 's vencidas' : ' vencida'),
    'Ver', function () { B12.admDesenhar('contas'); });

  /* 6. carros passando da data */
  var atrasados = (B12.patioHoje() || []).filter(function (v) {
    return v.saidaPrevista && v.saidaPrevista < hoje; });
  if (atrasados.length) add(false, atrasados.length + ' carro' + (atrasados.length > 1 ? 's' : '') +
    ' passou da data no pátio', 'Ver', function () { B12.admDesenhar('patio'); });

  if (!itens.length) {
    raiz.appendChild(bloco('<div class="cx nota entra entra-1"><h3>Nada pendente</h3>' +
      '<p>Os horários estão montados, ninguém está na Ilha sem volta e não há conta vencida. ' +
      'Bom dia de trabalho.</p></div>'));
    return;
  }
  itens.sort(function (a, b) { return (b.urgente ? 1 : 0) - (a.urgente ? 1 : 0); });

  var urgentes = itens.filter(function (x) { return x.urgente; }).length;
  var b = bloco(
    '<div class="cx ' + (urgentes ? 'aviso' : 'nota') + ' entra entra-1">' +
    '<div class="cx-topo"><h3>Seus lembretes</h3>' +
    '<span style="font-size:12px;color:var(--gelo-3)">' + itens.length + '</span></div>' +
    '<div class="lembretes">' + itens.map(function (x, i) {
      return '<div class="lb' + (x.urgente ? ' urgente' : '') + '">' +
        '<span class="lb-ponto"></span><span class="lb-txt">' + esc(x.texto) + '</span>' +
        '<button type="button" class="mini-btn" data-lb="' + i + '">' + x.rotulo + '</button></div>';
    }).join('') + '</div></div>');
  b.querySelectorAll('[data-lb]').forEach(function (btn) {
    btn.onclick = function () { itens[Number(btn.dataset.lb)].acao(); };
  });
  raiz.appendChild(b);
}

function pEscala(raiz) {
  var dia = diaEscala || B12.hoje();
  var e = B12.escalaDoDia(dia);
  var totalIda = e.idas.reduce(function (t, x) { return t + x.pax; }, 0);
  var totalVolta = e.voltas.reduce(function (t, x) { return t + x.pax; }, 0);
  var pendentes = B12.semHorarioDeVolta(dia);

  raiz.appendChild(bloco(
    '<div style="display:flex;gap:8px;align-items:center;padding:12px" class="entra">' +
    '<button class="btn sec" style="margin:0;width:auto;padding:11px 14px" id="b-ontem">‹</button>' +
    '<input type="date" id="d-escala" value="' + dia + '" style="flex:1;text-align:center">' +
    '<button class="btn sec" style="margin:0;width:auto;padding:11px 14px" id="b-amanha">›</button>' +
    '</div>' +
    '<div class="placar entra entra-1">' +
      tile(e.voltas.length,'Horários de retorno','n') +
      tile(totalVolta,'Passageiros no retorno','n','destaque') +
      tile(pendentes.length,'Sem volta marcada','n', pendentes.length ? 'alerta' : '') +
      tile(B12.EMBARCACOES.length,'Embarcações','n') +
    '</div>' +
    '<div style="padding:0 12px">' +
    '<button class="btn pri" id="b-nova-volta">+ Horário de retorno</button></div>' +
    '<div class="ajuda" style="margin:8px 12px 0">A <b>ida</b> é livre: a lancha sai quando ' +
    'tem gente, e quem atende registra no Cadastro. Aqui ficam só os <b>retornos</b>, que ' +
    'você monta na véspera.</div>'
  ));
  var campo = raiz.querySelector('#d-escala');
  campo.onchange = function () { diaEscala = campo.value; B12.admDesenhar('escala'); };
  raiz.querySelector('#b-ontem').onclick = function () {
    diaEscala = B12.diaMais(dia, -1); B12.admDesenhar('escala'); };
  raiz.querySelector('#b-amanha').onclick = function () {
    diaEscala = B12.diaMais(dia, 1); B12.admDesenhar('escala'); };
  raiz.querySelector('#b-nova-volta').onclick = function () { formSaida('volta', dia); };

  raiz.appendChild(blocoHorarios(dia));

  /* ---- pedidos que chegaram pelo app e ainda não têm saída ---- */
  var novos = B12.pedidosNovos();
  if (novos.length) {
    var cxN = bloco('<div class="cx nota"><h3>' + novos.length + ' pedido' + (novos.length > 1 ? 's' : '') +
      ' de reserva esperando você</h3><p>Chegaram pelo app. Escolha a saída e confirme: o passageiro ' +
      'entra na escala e a venda entra no caixa.</p>' +
      '<div class="lista" style="margin:12px 0 0">' + novos.map(function (r) {
        var idasDoDia = B12.saidasDoDia(r.ida, 'ida');
        return '<div class="cx" style="margin:0 0 9px;padding:12px;background:var(--noite-3)">' +
          '<div style="display:flex;gap:10px;align-items:flex-start">' +
          '<span class="tag">' + r.cod + '</span><div style="flex:1;min-width:0">' +
          '<b>' + r.nome + '</b><div style="font-size:12px;color:var(--gelo-3);margin-top:2px">' +
          r.pax + (r.pax > 1 ? ' pessoas' : ' pessoa') + ' · ' + r.destino + ' · ' + B12.dataBR(r.ida) +
          (r.volta ? ' a ' + B12.dataBR(r.volta) : '') + ' · ' + r.faixa +
          (r.placa ? ' · 🚗 ' + r.placa : '') + (r.total != null ? ' · ' + B12.brl(r.total) : '') +
          '</div></div></div>' +
          (idasDoDia.length ?
            '<div style="display:flex;gap:8px;margin-top:10px;align-items:center">' +
            '<select data-sel="' + r.id + '" style="flex:1;padding:10px 12px">' +
            idasDoDia.map(function (sd) {
              var oc = B12.DB.reservas.filter(function (x) { return x.saidaId === sd.id; })
                .reduce(function (t, x) { return t + (x.pax || 1); }, 0);
              return '<option value="' + sd.id + '">' + sd.hora + ' · ' + sd.destino + ' · ' +
                (sd.vagas - oc) + ' lugares</option>'; }).join('') + '</select>' +
            '<button class="mini-btn" data-conf="' + r.id + '">Confirmar</button></div>'
            : '<div style="font-size:12px;color:var(--atencao);margin-top:9px">Não há saída de ida em ' +
              B12.dataBR(r.ida) + '. Crie uma acima e volte aqui.</div>') +
          '<div style="display:flex;gap:8px;margin-top:8px">' +
          '<button class="mini-btn" style="background:#25D366;color:#04240F" data-zapnovo="' + r.id + '">WhatsApp</button>' +
          '</div></div>';
      }).join('') + '</div></div>');
    raiz.appendChild(cxN);
    cxN.querySelectorAll('[data-conf]').forEach(function (b) {
      b.onclick = function () {
        var sel = cxN.querySelector('[data-sel="' + b.dataset.conf + '"]');
        var res = B12.confirmarReserva(b.dataset.conf, sel.value);
        if (res.erro) { b.textContent = res.erro; return; }
        B12.admDesenhar('escala');
        B12.folhaMensagem('confirmacao', { nome: res.reserva.nome, whats: res.reserva.zap,
          cod: res.reserva.cod, ida: res.reserva.ida, volta: res.reserva.volta,
          hora: res.saida.hora, pax: res.reserva.pax, total: res.reserva.total });
      };
    });
    cxN.querySelectorAll('[data-zapnovo]').forEach(function (b) {
      b.onclick = function () {
        var r = B12.reservaPorId(b.dataset.zapnovo);
        B12.escolherMensagem({ nome: r.nome, whats: r.zap, cod: r.cod, ida: r.ida, volta: r.volta,
          pax: r.pax, total: r.total });
      };
    });
  }

  if (pendentes.length) {
    var av = bloco('<div class="cx aviso"><h3>' + pendentes.length + ' pessoa' +
      (pendentes.length>1?'s voltam':' volta') + ' hoje sem horário marcado</h3>' +
      '<p>Mande a lista de horários para elas escolherem.</p>' +
      '<div class="lista" style="margin:12px 0 0">' + pendentes.map(function (r) {
        return '<div class="linha toca" data-pend="' + (r.id || r.cod) + '">' +
          '<span class="tag">' + r.cod + '</span><div class="d"><b>' + r.nome + '</b>' +
          '<small>' + r.pax + (r.pax>1?' pessoas':' pessoa') + '</small></div>' +
          '<span class="pilula vencendo">avisar</span></div>'; }).join('') + '</div></div>');
    raiz.appendChild(av);
    av.querySelectorAll('[data-pend]').forEach(function (li) {
      li.onclick = function () {
        var r = pendentes.filter(function (x) { return (x.id||x.cod) === li.dataset.pend; })[0];
        B12.folhaMensagem('volta', { nome:r.nome, whats:r.zap, cod:r.cod,
          horarios: e.voltas.map(function (v) { return v.saida.hora +
            (v.pax >= v.saida.vagas ? ' (lotado)' : ''); }) });
      };
    });
  }

  desenhaSentido(raiz, 'Voltando da Ilha', e.voltas, dia, 'volta');

  var fim = bloco('<div style="padding:0 12px 12px">' +
    '<button class="btn sec" style="margin:0" id="b-escala-zap">' +
    'Mandar a escala para o marinheiro</button></div>');
  raiz.appendChild(fim);
  fim.querySelector('#b-escala-zap').onclick = function () {
    var linhas = e.idas.concat(e.voltas).map(function (x) {
      return x.saida.hora + ' — ' + x.saida.destino + ' — ' + x.pax +
        (x.pax === 1 ? ' passageiro' : ' passageiros'); });
    B12.folhaMensagem('grupo', { data: dia, linhas: linhas.length ? linhas : ['sem saídas'] });
  };
}

function desenhaSentido(raiz, titulo, lista, dia, sentido) {
  raiz.appendChild(bloco('<div class="faixa-sec"><div class="tit"><h2>' + titulo + '</h2>' +
    '<span style="font-size:12px;color:var(--gelo-3)">' + lista.length +
    (lista.length === 1 ? ' saída' : ' saídas') + '</span></div></div>'));
  if (!lista.length) {
    raiz.appendChild(bloco('<div class="vazio" style="padding:26px"><b>Nenhuma saída marcada</b>' +
      '<p>Toque no botão acima para criar o primeiro horário do dia.</p></div>'));
    return;
  }
  var cx = document.createElement('div'); cx.className = 'lista';
  cx.innerHTML = lista.map(function (x) {
    var s = x.saida, cheio = x.pax / s.vagas;
    return '<div class="cx" style="margin:0 0 10px;padding:13px">' +
      '<div style="display:flex;align-items:center;gap:12px">' +
      '<div class="horario">' + s.hora + '</div>' +
      '<div style="flex:1;min-width:0"><b style="font-size:14.5px">' + s.destino + '</b>' +
      '<div style="font-size:12px;color:var(--gelo-3);margin-top:2px">' +
      (s.marinheiro ? s.marinheiro + ' · ' : '') + x.pax + ' de ' + s.vagas + ' lugares</div>' +
      '<div class="medidor" style="margin-top:7px"><i style="width:' +
      Math.min(100, cheio*100).toFixed(0) + '%;background:' +
      (cheio >= 1 ? C.ruim : cheio > 0.8 ? C.aten : C.turq) + '"></i></div></div>' +
      '<button class="mini-btn" data-msgsaida="' + s.id + '">avisar</button></div>' +
      (x.passageiros.length ? '<div class="passageiros">' + x.passageiros.map(function (p) {
        return '<div class="pass" data-pass="' + (p.id || p.cod) + '">' +
          '<span class="pnome">' + p.nome + '</span>' +
          '<span class="ppax">' + p.pax + 'p</span>' +
          (p.zap ? '<button class="zapzinho" data-zap="' + (p.id || p.cod) + '" ' +
            'aria-label="Falar com ' + p.nome + '">' +
            '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">' +
            '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Z"/>' +
            '</svg></button>' : '') + '</div>'; }).join('') + '</div>'
        : '<div class="semninguem">Ninguém marcado neste horário ainda</div>') +
      '</div>';
  }).join('');
  raiz.appendChild(cx);
  cx.querySelectorAll('[data-zap]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();
      var p = B12.DB.reservas.filter(function (r) {
        return (r.id || r.cod) === b.dataset.zap; })[0];
      if (p) B12.escolherMensagem({ nome:p.nome, whats:p.zap, cod:p.cod,
        ida:p.ida, volta:p.volta, pax:p.pax, total:p.total });
    };
  });
  cx.querySelectorAll('[data-msgsaida]').forEach(function (b) {
    b.onclick = function () {
      var x = lista.filter(function (y) { return y.saida.id === b.dataset.msgsaida; })[0];
      if (!x) return;
      B12.folhaMensagem('grupo', { data: dia,
        linhas: [x.saida.hora + ' — ' + x.saida.destino + ' — ' + x.pax + ' passageiros'],
        obs: 'Saída ' + (sentido === 'ida' ? 'para a Ilha' : 'de volta') + '.' });
    };
  });
}

function formSaida(sentido, dia) {
  B12.folha({
    titulo: sentido === 'ida' ? 'Nova saída de ida' : 'Nova saída de volta',
    sub: sentido === 'ida' ? 'Leva os passageiros para a Ilha' : 'Traz os passageiros da Ilha',
    corpo:
      B12.f_campo('Horário', 'hora', { tipo:'time', valor: sentido==='ida'?'08:30':'17:00', obrig:true }) +
      B12.f_campo('Data', 'data', { tipo:'date', valor: dia, obrig:true }) +
      B12.f_lista('Destino', 'destino', sentido === 'ida'
        ? B12.DESTINOS : ['Pontal do Sul'], sentido === 'ida' ? 'Brasília' : 'Pontal do Sul') +
      B12.f_lista('Embarcação', 'embarcacao',
        B12.EMBARCACOES.map(function (e) { return [e.id, e.nome]; }), 'l01') +
      B12.f_campo('Marinheiro', 'marinheiro', { dica:'quem leva', max:30 }) +
      B12.f_campo('Lugares', 'vagas', { tipo:'number', modo:'numeric', valor:B12.CAPACIDADE, passo:'1' }) +
      B12.f_campo('Observação', 'obs', { dica:'opcional', max:80 }),
    acao: 'Criar saída',
    aoSalvar: function (d) { d.sentido = sentido; return B12.novaSaida(d); },
    depois: function () { B12.admDesenhar('escala'); }
  });
}

/* ============================================================== MENSAGENS */
function pMsgs(raiz) {
  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Mensagens prontas</h3>' +
    '<p>Modelos escritos para o WhatsApp, com o nome e os dados da pessoa já preenchidos. ' +
    'O app monta o texto, deixa você <b>editar antes de mandar</b> e abre a conversa. ' +
    '<b>Quem aperta enviar é você.</b></p>' +
    /* 24/11/2026: ele perguntou como mandar para várias pessoas da Ilha de
       uma vez. Este é o caminho — e ele leva para uma tela que diz, logo de
       cara, o que cada canal faz de verdade. */
    '<button type="button" class="btn pri" id="b-varias" style="margin-top:12px">' +
    'Mandar para várias pessoas</button>' +
    '<div class="ajuda" style="margin-top:8px">Escolha quem está na Ilha e mande por ' +
    'WhatsApp (um a um, você aperta enviar), por aviso no app ou por e-mail ' +
    '(esses dois saem todos de uma vez).</div></div>'
  ));
  var bv = raiz.querySelector('#b-varias');
  if (bv) bv.onclick = function () {
    /* 24/11/2026, "lembre da mensagem de retorno padrão": ela é a mensagem
       que ele mais manda para a Ilha inteira, e não estava nesta lista — ele
       teria de reescrever o texto à mão toda véspera. Entra aqui, sempre em
       primeiro, montada com os horários de retorno de AMANHÃ, que são
       editáveis em Horário de travessia. E já vem sem nome dentro, que é como
       ele mesmo mandava no WhatsApp. */
    var am = B12.diaMais(B12.hoje(), 1), rec = B12.recadoDeVolta(am);
    var prontas = [{ id: '__retorno', nome: 'Recado do retorno (amanhã)',
      quando: rec.semGrade ? 'FALTA MONTAR OS HORÁRIOS DE AMANHÃ'
                           : 'horários: ' + rec.horas.join(' · '),
      texto: rec.texto }];
    var minhas2 = prontas.concat(B12.minhasMensagens());

    B12.folha({ titulo: 'Qual mensagem?', sub: 'depois você escolhe para quem',
      corpo: (rec.semGrade
          ? '<div class="cx aviso" style="margin:0 0 12px"><p>Os horários de retorno de ' +
            'amanhã ainda não foram montados — o recado vai sair sem eles.</p></div>'
          : '') +
        '<div class="escolhas">' + minhas2.map(function (m) {
        return '<button type="button" class="escolha" data-qual="' + esc(m.id) + '">' +
          '<span><b>' + esc(m.nome) + '</b><br><small>' + esc(m.quando || '') + '</small></span>' +
          '</button>'; }).join('') + '</div>' +
        (minhas2.length === 1
          ? '<div class="ajuda" style="margin-top:12px">Você ainda não escreveu mensagens suas. ' +
            'Dá para criar aqui embaixo, na lista <b>Minhas mensagens</b>.</div>' : ''),
      acao: 'Fechar', aoSalvar: function () { return { ok: true }; },
      aoAbrir: function (form) {
        form.querySelectorAll('[data-qual]').forEach(function (b) {
          b.onclick = function () {
            var m = minhas2.filter(function (x) { return x.id === b.dataset.qual; })[0];
            B12.fecharFolha();
            B12.formMandarPara(m);
          };
        });
      } });
  };
  /* as dele primeiro: são as que ele escreveu e usa mais */
  var minhas = B12.minhasMensagens();
  raiz.appendChild(bloco(
    '<div class="faixa-sec"><div class="tit"><h2>Minhas mensagens</h2>' +
    '<span style="font-size:12px;color:var(--gelo-3)">' + minhas.length + '</span></div></div>' +
    (minhas.length
      ? '<div class="lista" id="lista-minhas">' + minhas.map(function (m) {
          return '<div class="linha"><div class="d" data-minha="' + m.id + '" style="cursor:pointer">' +
            '<b>' + esc(m.nome) + '</b><small>' + esc(m.texto.replace(/\*/g, '').slice(0, 60)) + '…</small></div>' +
            '<div style="display:flex;gap:6px;flex:none">' +
            '<button type="button" class="mini-btn" data-edit="' + m.id + '">Editar</button>' +
            '<button type="button" class="mini-btn" data-apagar="' + m.id + '">Apagar</button></div></div>'; }).join('') + '</div>'
      : '<div class="cx" style="margin-top:0"><p>Você ainda não escreveu nenhuma. ' +
        'Crie as suas: aquela do bom dia, a de mau tempo, a de agradecer depois da viagem.</p></div>') +
    '<div style="padding:0 12px">' +
    '<button type="button" class="btn pri" id="b-nova-msg">Criar uma mensagem</button></div>' +
    '<div class="faixa-sec"><div class="tit"><h2>Modelos de fábrica</h2></div></div>'
  ));

  var l = document.createElement('div'); l.className = 'lista';
  l.innerHTML = B12.MODELOS.map(function (m) {
    return '<div class="linha toca" data-modelo="' + m.id + '">' +
      '<span class="tag" style="background:' + m.cor + '22;color:' + m.cor + '" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>' +
      '</span><div class="d"><b>' + m.nome + '</b><small>' + m.quando + '</small></div>' +
      '<svg class="seta" viewBox="0 0 24 24" width="17" height="17" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></div>';
  }).join('');
  raiz.appendChild(l);
  l.querySelectorAll('[data-modelo]').forEach(function (li) {
    li.onclick = function () {
      var cli = B12.DB.clientes[0];
      B12.folhaMensagem(li.dataset.modelo, cli
        ? { nome: cli.nome, whats: cli.whats, cod: 'B12-4821', ida: B12.hoje(),
            volta: B12.diaMais(B12.hoje(), 3), pax: 2, total: 240 }
        : { nome: 'Ana', cod: 'B12-4821', ida: B12.hoje(), pax: 2, total: 240 });
    };
  });
  raiz.appendChild(bloco(
    '<div class="cx nota"><h3>Como usar no dia a dia</h3>' +
    '<p>Na aba <b>Escala</b>, cada passageiro tem um botão verde do WhatsApp ao lado do nome. ' +
    'Toque nele e escolha o modelo: confirmar, lembrar da véspera, mandar os horários de volta ' +
    'ou avisar que o mar virou. Na aba <b>Clientes</b>, o mesmo vale para quem já viajou.</p></div>'));

  function re() { B12.admDesenhar('msgs'); }
  function abrirMinha(m) {
    var texto = B12.preencherMensagem(m.texto, {});
    B12.folha({ titulo: m.nome, sub: m.quando,
      corpo: '<div class="balao">' + esc(texto).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/\n/g, '<br>') + '</div>' +
        '<div class="ajuda" style="margin-top:12px">As marcas {nome}, {codigo}, {data} e {hora} são trocadas ' +
        'pelos dados da pessoa quando você manda pela ficha dela.</div>',
      acao: 'Copiar texto', aoSalvar: function () { B12.copiar(texto); return { ok: true }; },
      depois: function () { B12.aviso('Copiado. Cole no WhatsApp.', 'bom'); } });
  }
  function editor(m) {
    B12.folha({
      titulo: m ? 'Editar mensagem' : 'Nova mensagem',
      sub: 'Ela fica guardada e você usa quando quiser',
      corpo:
        '<input type="hidden" name="id" value="' + (m ? m.id : '') + '">' +
        B12.f_campo('Nome da mensagem', 'nome', { valor: m ? m.nome : '', obrig: true, max: 40,
          dica: 'Bom dia do embarque' }) +
        B12.f_campo('Quando usar', 'quando', { valor: m ? m.quando : '', max: 60,
          dica: 'na véspera da viagem' }) +
        '<label for="c-texto">Texto</label>' +
        '<textarea' + B12.SEM_AUTO + ' id="c-texto" name="texto" rows="7" placeholder="Oi, {nome}! ...">' +
        (m ? esc(m.texto) : '') + '</textarea>' +
        '<div class="ajuda">Use *asteriscos* para negrito. As marcas {nome}, {codigo}, {data} e {hora} ' +
        'viram os dados da pessoa na hora de enviar.</div>' +
        '<button type="button" class="btn sec" id="b-ia-escreve" style="margin-top:12px">' +
        'Pedir para a IA escrever</button>' +
        '<div class="ajuda" id="ia-msg-aviso"></div>',
      acao: m ? 'Salvar' : 'Criar mensagem',
      aoAbrir: function (form) {
        var b = form.querySelector('#b-ia-escreve'), av = form.querySelector('#ia-msg-aviso');
        b.onclick = function () {
          var assunto = form.querySelector('[name=nome]').value.trim() ||
                        form.querySelector('[name=quando]').value.trim();
          if (!assunto) { av.textContent = 'Escreva antes o nome ou o "quando usar", para eu saber do que se trata.';
            av.style.color = 'var(--ruim)'; return; }
          b.disabled = true; b.textContent = 'Escrevendo…'; av.textContent = ''; av.style.color = '';
          B12.iaEscreverMensagem('Escreva a mensagem de WhatsApp para: ' + assunto +
            '. Contexto: ' + (form.querySelector('[name=quando]').value.trim() || 'uso geral') + '.')
            .then(function (t) {
              form.querySelector('[name=texto]').value = t;
              av.textContent = 'Pronto. Leia, ajuste o que quiser e salve.'; av.style.color = 'var(--bom)';
            })
            .catch(function (e) { av.textContent = e.message; av.style.color = 'var(--ruim)'; })
            .finally(function () { b.disabled = false; b.textContent = 'Pedir para a IA escrever'; });
        };
      },
      aoSalvar: function (d) { return B12.salvarMinhaMensagem(d); },
      depois: function () { re(); B12.aviso('Mensagem guardada.', 'bom'); }
    });
  }
  var bn = raiz.querySelector('#b-nova-msg');
  if (bn) bn.onclick = function () { editor(null); };
  raiz.querySelectorAll('[data-minha]').forEach(function (b) {
    b.onclick = function () { abrirMinha(minhas.filter(function (x) { return x.id === b.dataset.minha; })[0]); };
  });
  raiz.querySelectorAll('[data-edit]').forEach(function (b) {
    b.onclick = function () { editor(minhas.filter(function (x) { return x.id === b.dataset.edit; })[0]); };
  });
  raiz.querySelectorAll('[data-apagar]').forEach(function (b) {
    b.onclick = function () {
      var m = minhas.filter(function (x) { return x.id === b.dataset.apagar; })[0];
      if (confirm('Apagar a mensagem "' + m.nome + '"?')) { B12.apagarMinhaMensagem(m.id); re(); }
    };
  });
}


/* ------------------------------------------------------------------ DADOS
   Tudo sai do app: Excel, PDF para o contador e cópia completa. */
/* ------------------------------------------- a faixa do modo demonstração
   Enquanto estiver ligado, TODO número da tela é mentira. Isso precisa estar
   escrito onde o dono olha, não escondido numa aba. */
function blocoDemo(raiz) {
  if (!B12.emDemo || !B12.emDemo()) {
    raiz.appendChild(bloco(
      '<div class="cx bom entra"><h3>Valendo</h3>' +
      '<p>Os dados de demonstração foram removidos. Tudo o que aparece no app agora é ' +
      'movimento de verdade da B12.</p></div>'));
    return;
  }
  var falsos = ['reservas','lancamentos','contas','saidas','patio','manutencoes','clientes']
    .reduce(function (t, k) {
      return t + (B12.DB[k] || []).filter(function (x) { return B12.ehDemo(x); }).length; }, 0);

  var b = bloco(
    '<div class="cx aviso entra"><h3>O app está em modo demonstração</h3>' +
    '<p>Existem <b>' + falsos + ' registros de mentira</b> na tela agora, e eles se recriam ' +
    'todo dia. <b>Caixa, Painel e Relatórios estão mostrando número inventado.</b> Serve para ' +
    'apresentar o app; não serve para tocar o negócio.</p>' +
    '<p style="margin-top:8px">Quando a B12 começar a usar de verdade, aperte o botão abaixo. ' +
    'Os registros falsos somem e não voltam. O que você já lançou de verdade fica.</p>' +
    '<button type="button" class="btn pri" id="b-sair-demo">Começar a usar valendo</button></div>');
  raiz.appendChild(b);

  b.querySelector('#b-sair-demo').onclick = function () {
    if (!confirm('Tirar os ' + falsos + ' registros de demonstração?\n\n' +
      'Isto não tem volta. O que foi lançado de verdade continua.')) return;
    var r = B12.sairDaDemo();
    alert(r.tirados + ' registros de demonstração saíram.\n\nA partir de agora todo número ' +
      'na tela é de verdade.');
    B12.admDesenhar('dados');
  };
}

/* ====================================================== CONTADOR
   O Dhalsin manda as entradas e as saídas para o escritório toda virada de
   mês. Isso vivia escondido em Estação -> Dados, no meio do backup; agora
   tem uma aba só, dentro do Financeiro, que é onde ele pensa em dinheiro.

   O documento principal é o LIVRO CAIXA (ver exportarPDFLivroCaixa): não
   existe formulário oficial, mas é esse o layout que todo escritório
   reconhece, com saldo acumulado linha a linha. */
function pContador(raiz) {
  var A = B12.DB.ajustes, C = A.contador || { nome:'', email:'', obs:'' };
  var opcoes = [['mesPassado','Mês passado'], ['mes','Este mês'],
                ['ano','Este ano'], ['tudo','Tudo, desde o começo']];
  function re() { B12.admDesenhar('contador'); }

  /* o mesmo cálculo do PDF, para a tela não dizer um número e o papel outro */
  function contas(p) {
    var hoje = B12.hoje(), ym = B12.mesAtual(), de, ate, nome;
    if (p === 'mes')        { de = ym + '-01'; ate = ym + '-31'; nome = 'mês de ' + B12.mesBR(ym); }
    else if (p === 'mesPassado') { var m = B12.mesMais(ym, -1); de = m + '-01'; ate = m + '-31'; nome = 'mês de ' + B12.mesBR(m); }
    else if (p === 'ano')   { de = hoje.slice(0,4) + '-01-01'; ate = hoje.slice(0,4) + '-12-31'; nome = 'ano de ' + hoje.slice(0,4); }
    else                    { de = '0000-00-00'; ate = '9999-99-99'; nome = 'todo o período'; }
    var L = B12.DB.lancamentos.filter(function (l) { return l.data && l.data >= de && l.data <= ate; });
    var e = 0, s = 0, demo = 0;
    L.forEach(function (l) {
      if (l.demo) demo++;
      if (l.tipo === 'entrada') e += l.valor; else s += l.valor;
    });
    return { nome:nome, n:L.length, entradas:e, saidas:s, resultado:e - s, demo:demo };
  }

  var escolhido = pContador.periodo || 'mesPassado';
  var k = contas(escolhido);

  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Mandar as entradas e saídas para o contador</h3>' +
    '<p>Escolha o período, baixe o <b>Livro Caixa</b> e mande para o escritório. ' +
    'É o documento que o contador espera: data, histórico, entrada, saída e o saldo ' +
    'andando linha a linha.</p>' +
    '<label for="ct-periodo" style="margin-top:12px">Período</label>' +
    '<select id="ct-periodo">' + opcoes.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === escolhido ? ' selected' : '') + '>' +
        o[1] + '</option>'; }).join('') + '</select></div>' +

    '<div class="placar entra entra-1">' +
      tile(k.entradas, 'Entradas', 'brl', 'destaque') +
      tile(k.saidas, 'Saídas', 'brl') +
      tile(k.resultado, 'Resultado', 'brl', k.resultado < 0 ? 'alerta' : '') +
      tile(k.n, 'Lançamentos', 'n') +
    '</div>' +

    (k.demo
      ? '<div class="cx aviso entra entra-2"><h3>' + k.demo + ' lançamento' +
        (k.demo > 1 ? 's são' : ' é') + ' de demonstração</h3>' +
        '<p>Não mande este período para o contador ainda. Em <b>Estação → Dados</b> existe o ' +
        'botão “Começar a usar valendo”: ele tira todos os números falsos de uma vez.</p></div>'
      : '') +

    '<div class="cx entra entra-2"><h3>Os papéis</h3>' +
    '<button type="button" class="btn pri" id="b-ct-caixa">Livro Caixa em PDF</button>' +
    '<div class="ajuda">O documento principal. Art. 63, I da Resolução CGSN nº 140/2018 — ' +
    'a lei obriga a escriturar toda a movimentação, mas não fixa um modelo de formulário; ' +
    'este é o layout que a contabilidade reconhece.</div>' +
    '<button type="button" class="btn sec" id="b-ct-relat" style="margin-top:12px">' +
    'Relatório financeiro em PDF</button>' +
    '<div class="ajuda">O mesmo período visto por categoria e por forma de pagamento. ' +
    'Vai junto quando o contador pede o detalhe.</div>' +
    '<button type="button" class="btn sec" id="b-ct-xlsx" style="margin-top:12px">' +
    'Planilha Excel (.xlsx)</button>' +
    '<div class="ajuda">Oito abas, com data e valor como número — é o que ele filtra e soma.</div>' +
    '<div id="ct-aviso" class="ajuda" style="margin-top:12px"></div></div>' +

    /* 13/10: o contador também precisa do que veio antes do app. Fica num
       bloco à parte e NÃO entra no Livro Caixa: aquele papel é a escrituração
       do app, e misturar planilha com 45 meses em branco dentro dele seria
       entregar um livro que não fecha com o extrato. */
    (function () {
      var h = B12.historico(
        escolhido === 'tudo' ? '2000-01-01' : (escolhido === 'ano' ? B12.hoje().slice(0,4) + '-01-01' : '2099-01-01'),
        escolhido === 'tudo' ? '2099-12-31' : (escolhido === 'ano' ? B12.hoje().slice(0,4) + '-12-31' : '2000-01-01'));
      var R = B12.HIST_RESUMO;
      return '<div class="cx entra entra-25"><h3>A planilha de antes do app</h3>' +
        '<p>De ' + B12.mesBR(R.primeiro) + ' a ' + B12.mesBR(R.ultimo) + ': <b>' +
        B12.n(R.lancamentos) + '</b> lançamentos, <b>' + B12.n(R.passageiros) +
        '</b> passageiros e <b>' + B12.brl(R.receita) + '</b> de receita.</p>' +
        (h.meses
          ? '<p style="margin-top:8px">Dentro do período escolhido: <b>' + h.meses +
            (h.meses === 1 ? ' mês' : ' meses') + '</b>, ' + B12.n(h.passageiros) +
            ' passageiros, ' + B12.brl(h.total) + '.</p>'
          : '<p class="ajuda" style="margin-top:8px">O período escolhido não pega nada da ' +
            'planilha — ela termina em ' + B12.mesBR(R.ultimo) + '.</p>') +
        '<p class="ajuda" style="margin-top:9px"><b>Ela não entra no Livro Caixa.</b> São ' +
        R.mesesEmBranco + ' meses sem registro nenhum e ' + B12.n(R.semDataValida) +
        ' linhas sem data válida: um livro feito com isso não fecharia com o extrato do ' +
        'banco. Para ver ano a ano, use <b>Relatórios</b>.</p>' +
        '<button type="button" class="btn sec" data-ir-aba="relat">Abrir Relatórios</button></div>';
    })() +

    '<div class="cx entra entra-3"><h3>Seu contador</h3>' +
    (C.email
      ? '<p><b>' + esc(C.nome || C.email) + '</b><br>' +
        '<span style="color:var(--gelo-3)">' + esc(C.email) + '</span></p>' +
        (C.obs ? '<p class="ajuda" style="margin-top:6px">' + esc(C.obs) + '</p>' : '') +
        '<button type="button" class="btn pri" id="b-ct-mandar">Escrever o e-mail para ele</button>' +
        '<div class="ajuda">O app abre o e-mail já escrito com os números do período. ' +
        'Anexe os arquivos que você baixou — o navegador não deixa um site anexar sozinho.</div>' +
        '<button type="button" class="btn sec" id="b-ct-editar" style="margin-top:12px">' +
        'Trocar os dados do contador</button>'
      : '<p>Guarde aqui o e-mail do escritório e o app escreve a mensagem pronta todo mês.</p>' +
        '<button type="button" class="btn pri" id="b-ct-editar">Cadastrar o contador</button>') +
    '</div>'
  ));

  function avisar(t, ok) {
    var a = raiz.querySelector('#ct-aviso');
    if (a) { a.textContent = t; a.style.color = ok ? 'var(--bom)' : 'var(--ruim)';
             a.setAttribute('role', ok ? 'status' : 'alert'); }
    B12.aviso(t, ok ? 'bom' : 'ruim');
  }
  raiz.querySelectorAll('[data-ir-aba]').forEach(function (b) {
    b.onclick = function () { B12.admDesenhar(b.dataset.irAba); };
  });
  raiz.querySelector('#ct-periodo').onchange = function () {
    pContador.periodo = this.value; re();
  };
  raiz.querySelector('#b-ct-caixa').onclick = function () {
    var r = B12.exportarPDFLivroCaixa(escolhido);
    avisar('Livro Caixa gerado: ' + r.lancamentos + ' lançamento' + (r.lancamentos === 1 ? '' : 's') +
      ', ' + r.paginas + ' página' + (r.paginas > 1 ? 's' : '') + ', saldo final ' +
      B12.brl(r.saldo, 2) + '. Procure na pasta de downloads.', true);
  };
  raiz.querySelector('#b-ct-relat').onclick = function () {
    var r = B12.exportarPDFContador(escolhido);
    avisar('Relatório gerado: ' + r.paginas + ' página' + (r.paginas > 1 ? 's' : '') + '.', true);
  };
  raiz.querySelector('#b-ct-xlsx').onclick = function () {
    var r = B12.exportarExcel(escolhido);
    avisar('Excel gerado: ' + r.linhas + ' lançamentos, ' + Math.round(r.bytes/1024) + ' KB.', true);
  };

  var ed = raiz.querySelector('#b-ct-editar');
  if (ed) ed.onclick = function () {
    B12.folha({
      titulo: 'Seu contador', sub: 'Fica guardado só neste app',
      corpo:
        B12.f_campo('Nome ou escritório', 'nome', { valor: C.nome, max: 60,
          dica: 'Contabilidade Beira-Mar' }) +
        B12.f_campo('E-mail', 'email', { tipo:'email', valor: C.email, max: 90, obrig: true,
          dica: 'contato@escritorio.com.br' }) +
        B12.f_campo('Observação', 'obs', { valor: C.obs, max: 120,
          dica: 'mandar até o dia 5 de cada mês' }),
      aoSalvar: function (d) {
        var em = String(d.email || '').trim();
        if (em.indexOf('@') < 1) return { erro: 'Escreva um e-mail válido.', campo: 'email' };
        A.contador = { nome: String(d.nome || '').trim(), email: em,
                       obs: String(d.obs || '').trim() };
        B12.salvar(); re();
        return { ok: true };
      }
    });
  };

  var mandar = raiz.querySelector('#b-ct-mandar');
  if (mandar) mandar.onclick = function () {
    var corpo = 'Olá!\n\nSeguem as entradas e saídas da Estação B12 referentes ao ' +
      k.nome + '.\n\n' +
      'Entradas: ' + B12.brl(k.entradas, 2) + '\n' +
      'Saídas: ' + B12.brl(k.saidas, 2) + '\n' +
      'Resultado: ' + B12.brl(k.resultado, 2) + '\n' +
      'Lançamentos: ' + k.n + '\n\n' +
      'Em anexo o Livro Caixa do período.\n\n' +
      B12.EMPRESA.dono + '\n' + B12.EMPRESA.nome + ' — CNPJ ' + B12.EMPRESA.cnpj;
    window.location.href = 'mailto:' + encodeURIComponent(C.email) +
      '?subject=' + encodeURIComponent('Estação B12 — movimento do ' + k.nome) +
      '&body=' + encodeURIComponent(corpo);
  };
}


function pDados(raiz) {
  blocoDemo(raiz);
  /* 12/11/2026 — blocoNuvem existia pronto e NINGUÉM o chamava. A linha de
     pendências mandava o dono para esta aba para "Entrar na nuvem" e aqui
     não havia botão nenhum. Sem este login não há sincronia nem aviso. */
  blocoNuvem(raiz);
  var n = B12.contagens(), cofre = B12.cofreCopias();
  var opcoes = [['tudo','Tudo, desde o começo'],['mes','Este mês'],['mesPassado','Mês passado'],['ano','Este ano']];
  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Seus dados saem do app quando você quiser</h3>' +
    '<p>Tudo o que está no painel pode ser baixado em Excel, em PDF para o contador e numa cópia completa ' +
    'para guardar. Hoje o banco mora neste aparelho; com a nuvem ligada ele mora no servidor, e continua ' +
    'saindo por aqui do mesmo jeito.</p>' +
    '<div class="placar" style="margin-top:12px">' +
    tile(n.clientes,'Clientes','n') + tile(n.lancamentos,'Lançamentos','n') + tile(n.reservas,'Reservas','n') +
    tile(n.patio,'Carros','n') + tile(n.manutencoes,'Manutenções','n') + tile(n.contas,'Contas','n') + '</div>' +
    '<label for="exp-periodo" style="margin-top:14px">Período</label>' +
    '<select id="exp-periodo">' + opcoes.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select>' +
    '<div class="ajuda">Vale para lançamentos, reservas, pátio, manutenção e contas. A lista de clientes e o histórico da planilha vão sempre inteiros.</div>' +
    '<button type="button" class="btn pri" id="b-xlsx">Baixar o Excel completo (.xlsx)</button>' +
    '<button type="button" class="btn sec" id="b-pdf-cont">PDF para o contador</button>' +
    '<button type="button" class="btn sec" id="b-pdf-cli">PDF da lista de clientes</button>' +
    '<div id="exp-aviso" class="ajuda" style="margin-top:10px"></div>' +
    '<p style="font-size:12px;margin-top:10px">O Excel tem 8 abas: Resumo, Entradas e saídas, Clientes, Reservas, ' +
    'Estacionamento, Manutenção, Contas e o Histórico da planilha (2015 a 2025). Datas e valores vão como número, ' +
    'para o contador somar e filtrar.</p></div>' +

    /* 16/11/2026: entregar o app a um cliente exigia zerar o movimento de
       teste, e não existia como. "Começar a usar valendo" tira só o que é
       demonstração — reserva com nome inventado e grade de teste ficavam. */
    '<div class="cx aviso entra entra-1"><h3>Entregar o app zerado</h3>' +
    '<p>Tira <b>todo o movimento</b> deste aparelho — reservas, clientes, ' +
    'lançamentos, horários, carros do pátio — e deixa a empresa valendo, pronta ' +
    'para o primeiro dia de quem vai usar.</p>' +
    '<p style="margin-top:8px">O que <b>fica</b>: preços, grade de horários, regras ' +
    'do pátio, dados da empresa e os textos. O histórico dos 11 anos da planilha ' +
    'também fica — ele não é movimento, é o passado da B12.</p>' +
    '<button type="button" class="btn sec" id="b-zerar" style="margin-top:12px">' +
    'Começar do zero</button>' +
    '<div class="ajuda">Baixe a cópia completa antes. Isto não tem volta.</div></div>' +

    '<div class="cx entra entra-1"><h3>Cópia de segurança</h3>' +
    '<p>A cópia completa (.json) é o app inteiro num arquivo. Guarde uma por semana no Drive ou no e-mail. ' +
    'Se o celular quebrar, abra o app noutro aparelho e restaure a partir dela.</p>' +
    '<button type="button" class="btn sec" id="b-json">Baixar a cópia completa (.json)</button>' +
    '<label class="btn sec arquivo" for="i-json">Restaurar de um arquivo' +
    '<input type="file" id="i-json" accept=".json,application/json"></label>' +
    '<h4 style="margin-top:16px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--gelo-3)">Cópias automáticas neste aparelho</h4>' +
    '<p style="font-size:12px;margin:4px 0 8px">O app guarda sozinho até 12 cópias, e nunca deixa uma cópia vazia apagar uma cheia.</p>' +
    (cofre.length ? '<table class="tabela">' + cofre.map(function (c, i) {
      var d = new Date(c.em);
      return '<tr><td><b>' + B12.dataBR(c.dia) + ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0') +
        '</b><div style="font-size:12px;color:var(--gelo-3)">' + c.peso + ' registros · ' + (c.motivo === 'mao' ? 'antes de restaurar' : 'automática') + '</div></td>' +
        '<td class="n"><button type="button" class="mini-btn" data-cofre="' + i + '">Voltar para esta</button></td></tr>'; }).join('') + '</table>'
      : '<p style="font-size:12px;color:var(--gelo-3)">Ainda não há cópias.</p>') +
    '</div>'
  ));

  function avisar(t, ok) {
    var a = document.getElementById('exp-aviso');
    a.textContent = t; a.style.color = ok ? 'var(--bom)' : 'var(--ruim)';
    a.setAttribute('role', ok ? 'status' : 'alert');
    B12.aviso(t, ok ? 'bom' : 'ruim');            /* o mesmo retorno do resto do app */
  }
  function per() { return document.getElementById('exp-periodo').value; }
  document.getElementById('b-xlsx').onclick = function () {
    var r = B12.exportarExcel(per());
    avisar('Excel gerado: ' + r.linhas + ' lançamentos e ' + r.clientes + ' clientes, ' + Math.round(r.bytes/1024) + ' KB. Procure na pasta de downloads.', true);
  };
  document.getElementById('b-pdf-cont').onclick = function () {
    var r = B12.exportarPDFContador(per());
    avisar('PDF gerado: ' + r.paginas + ' página' + (r.paginas > 1 ? 's' : '') + '. Procure na pasta de downloads.', true);
  };
  document.getElementById('b-pdf-cli').onclick = function () {
    var r = B12.exportarPDFClientes();
    avisar('PDF de clientes gerado: ' + r.paginas + ' página' + (r.paginas > 1 ? 's' : '') + '.', true);
  };
  document.getElementById('b-zerar').onclick = function () {
    var c = B12.contagens();
    var quanto = (c.reservas || 0) + (c.clientes || 0) + (c.lancamentos || 0) + (c.patio || 0);
    if (!confirm('Começar do zero?\n\nSai TODO o movimento deste aparelho: ' +
        'reservas, clientes, lançamentos, horários e carros do pátio.\n\n' +
        'Ficam os preços, a grade, as regras e os dados da empresa.\n\n' +
        'Isto NÃO tem volta. Baixe a cópia completa antes se ainda não baixou.')) return;
    var r = B12.comecarDoZero();
    alert('Pronto. Saíram ' + r.tirados + ' registros.\n\n' +
      'O app está zerado e valendo, pronto para o primeiro dia.');
    B12.admDesenhar('dados');
  };
  document.getElementById('b-json').onclick = function () {
    var r = B12.baixarCopia();
    avisar('Cópia completa gerada, ' + Math.round(r.bytes/1024) + ' KB. Guarde num lugar seguro.', true);
  };
  document.getElementById('i-json').onchange = function (ev) {
    var f = ev.target.files && ev.target.files[0]; if (!f) return;
    B12.lerCopia(f, function (r) {
      if (r.erro) return avisar(r.erro, false);
      var c = r.contagens, aqui = B12.contagens();
      var ok = confirm('Restaurar esta cópia?\n\nAqui hoje: ' + aqui.lancamentos + ' lançamentos · ' + aqui.clientes + ' clientes\n' +
        'No arquivo: ' + c.lancamentos + ' lançamentos · ' + c.clientes + ' clientes\n\nO que está aqui vai para as cópias automáticas antes da troca.');
      if (!ok) return;
      var x = B12.restaurar(r.copia);
      if (x.erro) return avisar(x.erro, false);
      B12.admDesenhar('dados');
      setTimeout(function () { avisar('Cópia restaurada: ' + x.contagens.lancamentos + ' lançamentos e ' + x.contagens.clientes + ' clientes.', true); }, 50);
    });
    ev.target.value = '';
  };
  raiz.querySelectorAll('[data-cofre]').forEach(function (b) {
    b.onclick = function () {
      var c = cofre[+b.dataset.cofre];
      if (!confirm('Voltar para a cópia de ' + B12.dataBR(c.dia) + ' (' + c.peso + ' registros)?\n\nO que está aqui agora vai para as cópias automáticas antes.')) return;
      var x = B12.cofreVoltar(+b.dataset.cofre);
      if (x.erro) return alert(x.erro);
      B12.admDesenhar('dados');
    };
  });
}


/* ----------------------------------------------------------------- PREÇOS
   O dono manda nos valores. Nada de preço fixo no código. */
function pPrecos(raiz) {
  var A = B12.DB.ajustes, T = A.tabela, P = B12.passeios(true);
  function re() { B12.admDesenhar('precos'); }
  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Você manda nos preços</h3>' +
    '<p>Tudo o que o cliente vê de valor sai daqui. Mudou, valeu na hora para quem abrir o app.</p>' +
    (A.precosConferidos ? '' :
      '<div class="cx aviso" style="margin:12px 0 0"><h3>Confira uma vez</h3><p>Os valores abaixo vieram do seu documento e da ' +
      'planilha. Abra "Editar preços da travessia", confira e salve: o aviso laranja some da tela do cliente.</p></div>') +
    '</div>' +

    '<div class="cx entra entra-1"><h3>Travessia</h3>' +
    '<table class="tabela"><tr><td><b>Travessia regular</b><div style="font-size:12px;color:var(--gelo-3)">lancha compartilhada · por pessoa, por trecho</div></td>' +
    '<td class="n">' + B12.brl(A.regular) + '</td></tr>' +
    ['dia','tarde','noite'].map(function (k) {
      return '<tr><td><b>Náutico Premium · ' + k + '</b><div style="font-size:12px;color:var(--gelo-3)">' + T[k].de + ' às ' + T[k].ate +
        ' · até 3 pessoas fixo, depois por pessoa</div></td><td class="n">' + B12.brl(T[k].fixo) + '<div style="font-size:12px;color:var(--gelo-3)">' +
        B12.brl(T[k].pessoa) + '/pessoa</div></td></tr>'; }).join('') +
    '<tr><td>Criança não paga até</td><td class="n">' + A.idadeCortesia + ' anos</td></tr>' +
    '<tr><td>Desconto no dinheiro</td><td class="n">' + String(Math.round((A.descDinheiro || 0) * 100)) + '%</td></tr></table>' +
    '<button type="button" class="btn pri" id="b-precos-trav">Editar preços da travessia</button>' +
    '<div class="cx ' + (B12.mostraPrecos() ? 'bom' : 'aviso') + '" style="margin:12px 0 0">' +
      '<h3>' + (B12.mostraPrecos() ? 'O cliente está vendo os valores' : 'O cliente NÃO vê valores') + '</h3>' +
      '<p>' + (B12.mostraPrecos()
        ? 'Na tela de reserva aparecem os preços de cada serviço e o total.'
        : 'Na tela de reserva aparece "sob consulta", e o valor é combinado por você no WhatsApp. ' +
          'Ligue quando a tabela estiver fechada.') + '</p>' +
      '<button type="button" class="btn sec peq" id="b-mostrar-precos">' +
      (B12.mostraPrecos() ? 'Esconder os valores do cliente' : 'Mostrar os valores ao cliente') +
      '</button></div></div>' +

    '<div class="cx entra entra-2"><h3>Passeios</h3>' +
    '<table class="tabela">' + P.map(function (p) {
      return '<tr' + (p.ativo ? '' : ' style="opacity:.55"') + '><td><b>' + p.nome + '</b>' + (p.ativo ? '' : ' <span class="selo-demo">escondido</span>') +
        '<div style="font-size:12px;color:var(--gelo-3)">' + p.dur + (p.extra ? ' · criado por você' : '') +
        (p.precoCrianca != null ? ' · criança ' + B12.brl(p.precoCrianca) : '') + '</div></td>' +
        '<td class="n">' + B12.brl(p.preco) + '<div style="margin-top:6px;display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap">' +
        '<button type="button" class="mini-btn" data-editar="' + p.id + '">Editar</button>' +
        '<button type="button" class="mini-btn" data-alternar="' + p.id + '">' + (p.ativo ? 'Esconder' : 'Mostrar') + '</button>' +
        (p.extra ? '<button type="button" class="mini-btn" data-apagar="' + p.id + '">Apagar</button>' : '') + '</div></td></tr>'; }).join('') +
    '</table>' +
    '<button type="button" class="btn sec" id="b-passeio-novo">Criar um passeio novo</button>' +
    '<p style="font-size:12px;margin-top:8px">Passeio novo entra na tela do cliente com foto padrão. Mande as fotos para o Eugênio montar a página completa dele.</p></div>' +

    '<div class="grade2 entra entra-3">' +
    '<div class="cx" style="margin:0"><h3>Estacionamento</h3><p>Diária de <b>' + B12.brl(A.diaria) + '</b>. ' +
    ((A.patio || {}).regra === '24h' ? 'Conta a cada 24 h' : 'Conta por dia de calendário') + ', cobra na ' +
    ((A.patio || {}).cobranca === 'chegada' ? 'chegada' : 'saída') + '.</p>' +
    '<button type="button" class="btn sec peq" id="b-diaria">Editar diária</button>' +
    '<button type="button" class="btn sec peq" id="b-regras">Regras, em Ajustes</button></div>' +
    '<div class="cx" style="margin:0"><h3>Maquininha</h3><p>' +
    ['credito','debito','pix','dinheiro'].map(function (k) { return k + ' ' + String(Math.round((A.taxas[k] || 0) * 10000) / 100).replace('.', ',') + '%'; }).join(' · ') +
    '</p><button type="button" class="btn sec peq" id="b-taxas">Editar taxas</button></div></div>'
  ));
  raiz.querySelector('#b-precos-trav').onclick = function () { B12.formPrecosTravessia(re); };
  raiz.querySelector('#b-mostrar-precos').onclick = function () {
    var r = B12.trocarMostraPrecos(!B12.mostraPrecos());
    B12.aviso(r.mostrando ? 'Os valores passaram a aparecer para o cliente.'
                          : 'Os valores sumiram da tela do cliente.', 'bom');
    re();
  };
  raiz.querySelector('#b-passeio-novo').onclick = function () { B12.formPasseio(null, re); };
  raiz.querySelector('#b-diaria').onclick = function () { B12.formDiaria(re); };
  raiz.querySelector('#b-taxas').onclick = function () { B12.formTaxas(re); };
  raiz.querySelector('#b-regras').onclick = function () { B12.formAjustes(re); };
  raiz.querySelectorAll('[data-editar]').forEach(function (b) { b.onclick = function () { B12.formPasseio(B12.acharPasseio(b.dataset.editar), re); }; });
  raiz.querySelectorAll('[data-alternar]').forEach(function (b) { b.onclick = function () { B12.alternarPasseio(b.dataset.alternar); re(); }; });
  raiz.querySelectorAll('[data-apagar]').forEach(function (b) { b.onclick = function () {
    var p = B12.acharPasseio(b.dataset.apagar);
    if (confirm('Apagar o passeio "' + p.nome + '"? Ele some da tela do cliente.')) { B12.apagarPasseio(p.id); re(); } }; });
}


/* -------------------------------------------------------------- ASSISTENTE
   O Dhalsin pergunta em português e o assistente responde lendo os dados do
   próprio app. O que mexe em dinheiro ou preço vira um cartão para confirmar. */
var iaSugestoes = [
  'Como foi o dia de hoje?',
  'Quem viaja amanhã?',
  'Quanto posso retirar este mês?',
  'Quais contas vencem esta semana?',
  'Quem são meus 5 melhores clientes?',
  'Tem carro no pátio passando da data?',
  'Compare este mês com o ano passado',
  'Qual a senha da equipe?',
];

function iaEscapa(s) {
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
/* o texto da IA vem simples: **negrito**, quebras de linha e listas com - */
function iaTexto(t) {
  return iaEscapa(t)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/^- (.+)$/gm, '<span class="ia-item">$1</span>')
    .replace(/\n/g, '<br>');
}

var iaCartao = B12.iaCartao, iaLigarCartao = B12.iaLigarCartao;
function pIA(raiz) {
  var d = B12.iaDados();
  var cx = bloco(
    '<div class="cx entra" style="padding-bottom:12px"><h3>Assistente da B12</h3>' +
    '<p>Pergunte em português. Ele lê os dados deste app para responder: caixa, agenda, ' +
    'clientes, pátio, contas, preços e o histórico da planilha.</p>' +
    '<div id="ia-estado"></div>' +
    '<div class="ia-credito">' +
      '<div class="ia-credito-topo"><span>Créditos</span><b>' + B12.brl(d.saldo, 2) + '</b></div>' +
      '<div class="medidor' + (d.saldo < d.posto * 0.15 ? ' aviso' : '') + '">' +
      '<i style="width:' + (d.posto ? Math.max(0, Math.min(100, d.saldo / d.posto * 100)).toFixed(1) : 0) + '%"></i></div>' +
      '<div class="ia-credito-pe"><span>' + d.perguntas + ' pergunta' + (d.perguntas === 1 ? '' : 's') +
        ' · gasto ' + B12.brl(d.gasto, 2) + (d.perguntas ? ' · cerca de ' + B12.brl(d.media, 2) + ' cada' : '') + '</span>' +
        '<button type="button" class="mini-btn" id="ia-recarregar">Mudar o teto</button></div>' +
      /* 24/11/2026. Ele perguntou onde se compra crédito, e a pergunta é o
         defeito: o número grande parecia uma carteira. Não é. É um teto que
         ele mesmo escreve. Esta linha diz de qual conta o dinheiro sai. */
      '<div class="ia-credito-dono">' + (
        d.chavePropria ? 'Teto de gasto · o dinheiro sai da <b>sua conta na Anthropic</b>'
        : d.ligado ? 'Teto de gasto · por enquanto o custo é da <b>Ti Artes</b>'
        : 'Teto de gasto. O assistente ainda não foi ligado.') + '</div>' +
    '</div>' +
    '<button type="button" class="btn sec" id="ia-chave" style="margin-top:12px">' +
      (d.chavePropria ? 'Trocar a minha chave de IA' : 'Ligar com a minha conta de IA') +
    '</button></div>'
  );
  raiz.appendChild(cx);

  var conversa = bloco('<div class="ia-conversa" id="ia-conversa" aria-live="polite"></div>');
  raiz.appendChild(conversa);

  var barra = bloco(
    '<div class="ia-sugestoes" id="ia-sugestoes">' + iaSugestoes.map(function (s) {
      return '<button type="button" class="ia-sug" data-sug="' + iaEscapa(s) + '">' + iaEscapa(s) + '</button>'; }).join('') + '</div>' +
    '<form class="ia-barra" id="ia-barra">' +
      '<input id="ia-campo" placeholder="Pergunte alguma coisa…" autocomplete="off" aria-label="Sua pergunta">' +
      '<button type="submit" class="ia-enviar" aria-label="Perguntar">' +
      '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
    '</form>' +
    '<div class="ia-pe"><button type="button" class="mini-btn" id="ia-limpar">Limpar conversa</button>' +
    '<span>As respostas são geradas por IA. Confira antes de decidir.</span></div>'
  );
  raiz.appendChild(barra);

  /* confere com o cofre e avisa antes de ele tentar perguntar */
  B12.iaTestar().then(function (e) {
    var el = document.getElementById('ia-estado'); if (!el) return;
    el.innerHTML = e.ligado ? '' :
      /* 23/11/2026: o recado precisa fazer sentido para QUEM LÊ. "sem cofre"
         é o assistente desligado de propósito na entrega — é uma escolha dele
         ligar, não uma pendência nossa. Os outros motivos continuam como
         estavam, porque aí é configuração mesmo. */
      '<div class="cx nota" style="margin:12px 0 0"><h3>' +
      (e.motivo === 'sem cofre' ? 'O assistente está desligado' : 'Assistente ainda não liberado') +
      '</h3><p>' + (
        e.motivo === 'sem cofre'
        ? 'Ele é um extra do app: um chat que lê os seus números e responde ' +
          '"como foi o mês", "quem está na Ilha sem volta", "quanto dá para retirar". ' +
          'Para ligar, fale com a Ti Artes — ou toque em <b>Ligar com a minha conta de IA</b> ' +
          'aqui embaixo e cole a sua chave. <b>O resto do painel funciona normalmente.</b>'
        : e.motivo === 'endereço ainda não liberado no cofre'
        ? 'Falta liberar este endereço no cofre. É um passo de um minuto. Enquanto isso, o resto do painel funciona normalmente.'
        : 'Falta ligar a chave. O resto do painel funciona normalmente.') + '</p></div>';
  });

  var area = document.getElementById('ia-conversa');
  if (!d.conversa) area.innerHTML = '<div class="ia-vazio"><b>Pergunte o que quiser sobre a B12</b>' +
    '<p>Toque numa das perguntas abaixo para começar.</p></div>';

  function desce() { area.scrollTop = area.scrollHeight; }
  function bolha(m) {
    if (m.papel === 'fim') { var p = area.querySelector('.ia-pensa'); if (p) p.remove(); return desce(); }
    if (area.querySelector('.ia-vazio')) area.innerHTML = '';
    var pensa = area.querySelector('.ia-pensa'); if (pensa && m.papel !== 'pensa') pensa.remove();
    var el = document.createElement('div');
    if (m.papel === 'pensa') { el.className = 'ia-bolha ia-pensa'; el.innerHTML = '<span></span><span></span><span></span>'; }
    else if (m.papel === 'proposta') { el.className = 'ia-proposta'; el.innerHTML = iaCartao(m.proposta); }
    else { el.className = 'ia-bolha ia-' + (m.papel === 'user' ? 'eu' : m.papel === 'erro' ? 'erro' : 'ele');
           el.innerHTML = iaTexto(m.texto); }
    area.appendChild(el); desce();
    if (m.papel === 'proposta') iaLigarCartao(el, m.proposta);
  }

  function perguntar(t) {
    var campo = document.getElementById('ia-campo');
    campo.value = ''; campo.blur();
    B12.iaPerguntar(t, bolha).then(function () { B12.admDesenhar('ia'); });
  }
  document.getElementById('ia-barra').onsubmit = function (e) {
    e.preventDefault(); perguntar(document.getElementById('ia-campo').value);
  };
  raiz.querySelectorAll('[data-sug]').forEach(function (b) {
    b.onclick = function () { perguntar(b.dataset.sug); };
  });
  document.getElementById('ia-limpar').onclick = function () {
    B12.iaLimpar(); B12.admDesenhar('ia'); B12.aviso('Conversa apagada.', 'bom');
  };
  document.getElementById('ia-recarregar').onclick = function () {
    var dd = B12.iaDados();
    B12.folha({ titulo: 'Teto de gasto do assistente', sub: 'Até quanto você aceita gastar com perguntas',
      corpo: '<div class="ajuda"><b>Este medidor não compra nada.</b> É um teto que você escreve, ' +
        'para o app parar de perguntar antes de passar do que você queria gastar.</div>' +
        '<div class="ajuda">O dinheiro de verdade sai ' + (dd.chavePropria
          ? 'da <b>sua conta na Anthropic</b>. É lá que se compra crédito: ' +
            '<a href="https://console.anthropic.com/settings/billing" target="_blank" rel="noopener">' +
            'console.anthropic.com</a> → Billing.'
          : 'da conta de quem ligou o assistente. Hoje é a <b>Ti Artes</b>. Para passar para a sua, ' +
            'feche isto e toque em <b>Ligar com a minha conta de IA</b>.') + '</div>' +
        '<div class="ajuda">Cada pergunta custa cerca de <b>R$ 0,02</b> no motor rápido — ' +
        'R$ 50 dão umas 2.500 perguntas.</div>' +
        B12.f_campo('Quanto acrescentar ao teto', 'valor', { tipo:'number', modo:'decimal', valor: 50, passo: '10', obrig: true }),
      acao: 'Subir o teto',
      aoSalvar: function (x) { return B12.iaRecarregar(x.valor); },
      depois: function () { B12.admDesenhar('ia'); B12.aviso('Teto atualizado.', 'bom'); } });
  };
  document.getElementById('ia-chave').onclick = function () {
    B12.formChaveIA(function (r) {
      B12.admDesenhar('ia');
      if (r && r.apagada) B12.aviso('Chave apagada deste aparelho.', 'bom');
      else if (r && r.ok) B12.aviso('Chave guardada. O assistente já responde.', 'bom');
    });
  };
  /* redesenha a conversa guardada */
  var h = (B12.DB.ajustes.ia || {}).historico || [];
  h.forEach(function (m) {
    if (m.role === 'user' && typeof m.content === 'string') bolha({ papel: 'user', texto: m.content });
    else if (m.role === 'assistant' && Array.isArray(m.content)) {
      var t = m.content.filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n').trim();
      if (t) bolha({ papel: 'assistant', texto: t });
    }
  });
}




/* ------------------------------------------------------------- NA ILHA
   Quem está lá agora, quando volta, e como falar com cada um num toque.
   É a tela da segurança: no fim do dia, ninguém fica esquecido na Ilha. */
var esc = iaEscapa;

/* quem viajou e ainda não pagou. Na B12 o cliente paga na saída, então esta
   lista é o caixa do dia esperando para entrar. */
function contasAbertasBloco() {
  var ab = B12.contasAbertas();
  if (!ab.length) return '';
  var soma = ab.reduce(function (s, c) { return s + c.total; }, 0);
  return '<div class="faixa-sec"><div class="tit"><h2>A receber na saída</h2>' +
    '<span style="font-size:12px;color:var(--gelo-3)">' + B12.brl(soma) + '</span></div></div>' +
    '<div class="pessoas">' + ab.map(function (c) {
      return '<div class="pes" style="border-left-color:var(--atencao)">' +
        '<div class="pes-cima"><div><b>' + esc(c.nome) + '</b>' +
        '<span class="pes-cod">' + c.cod + '</span></div>' +
        '<b style="font-size:16px;white-space:nowrap">' + B12.brl(c.total) + '</b></div>' +
        '<div class="pes-baixo">' +
          '<span>travessia ' + B12.brl(c.travessia) + '</span>' +
          (c.estacionamento ? '<span>pátio ' + B12.brl(c.estacionamento) + '</span>' : '') +
          (c.placa ? '<span>' + c.placa + '</span>' : '') + '</div>' +
        '<button type="button" class="btn pri peq" data-receber="' + c.id + '">Receber ' +
        B12.brl(c.total) + '</button></div>'; }).join('') + '</div>';
}

/* ===================================================== RESERVAS
   O Eugênio tirou o ícone "Reservas" da barra do turista e mandou ele para
   cá: a lista de quem reservou é do dono, não do cliente. Esta aba é a única
   tela do app onde TODAS as reservas aparecem juntas — as que chegaram pelo
   app, as que o balcão escreveu e as que vieram pelo WhatsApp e foram
   recuperadas. A primeira fatia é sempre "para confirmar", porque é a única
   que depende de alguém fazer alguma coisa. */
var resFiltro = 'confirmar';

function pReservas(raiz) {
  var hoje = B12.hoje();
  var vivas = B12.DB.reservas.filter(function (r) { return r.situacao !== 'cancelada'; });
  var confirmar = vivas.filter(function (r) { return r.situacao === 'pedida'; })
    .sort(function (a, b) { return String(b.criada || '').localeCompare(String(a.criada || '')); });
  var deHoje = vivas.filter(function (r) { return r.ida === hoje; });
  var proximas = vivas.filter(function (r) { return r.ida > hoje; })
    .sort(function (a, b) { return String(a.ida).localeCompare(String(b.ida)); });
  var todas = B12.DB.reservas.slice()
    .sort(function (a, b) { return String(b.ida).localeCompare(String(a.ida)); });

  var ABAS = [
    { id:'confirmar', nome:'Para confirmar', lista:confirmar,
      vazio:'Nenhuma reserva esperando resposta. Tudo em dia.' },
    { id:'hoje',      nome:'Chegam hoje',    lista:deHoje,
      vazio:'Ninguém marcado para chegar hoje.' },
    { id:'proximas',  nome:'Próximas',       lista:proximas,
      vazio:'Nenhuma reserva para os próximos dias.' },
    { id:'todas',     nome:'Todas',          lista:todas,
      vazio:'Nenhuma reserva ainda. A primeira aparece aqui assim que alguém reservar pelo app.' },
  ];
  var atual = ABAS.filter(function (a) { return a.id === resFiltro; })[0] || ABAS[0];

  function deOnde(r) {
    return r.origem === 'balcao' ? 'balcão'
         : r.recuperada ? 'WhatsApp'
         : r.origem === 'app' ? 'pelo app' : 'painel';
  }
  function selo(r) {
    if (r.situacao === 'cancelada') return '<span class="pend">cancelada</span>';
    if (r.situacao === 'pedida')    return '<span class="pend">esperando você confirmar</span>';
    if (r.situacao === 'concluída') return '<span>concluída</span>';
    return '<span>confirmada</span>';
  }
  function linha(r) {
    return '<button type="button" class="pes pes-bt" data-res="' + r.id + '">' +
      '<div class="pes-cima"><div><b>' + esc(r.nome || 'sem nome') + '</b>' +
        '<span class="pes-cod">' + esc(r.cod || '') + '</span></div>' +
        (r.zap ? '<span class="pes-zap" data-zap="' + esc(r.zap) + '" data-nome="' + esc(r.nome || '') +
          '" data-cod="' + esc(r.cod || '') + '" role="button" tabindex="0" ' +
          'aria-label="WhatsApp de ' + esc(r.nome || '') + '">WhatsApp</span>' : '') +
      '</div>' +
      '<div class="pes-baixo">' +
        '<span>' + (r.pax || 1) + ((r.pax || 1) > 1 ? ' pessoas' : ' pessoa') + '</span>' +
        '<span>chega ' + (r.ida === hoje ? 'hoje' : B12.dataBR(r.ida)) +
          (r.horaChegada ? ' às ' + r.horaChegada.replace(':', 'h') : '') + '</span>' +
        (r.volta ? '<span>volta ' + B12.dataBR(r.volta) + '</span>'
                 : '<span class="pend">sem data de volta</span>') +
        (r.placa ? '<span>' + esc(r.placa) + '</span>' : '') +
        '<span>' + deOnde(r) + '</span>' +
        selo(r) +
      '</div></button>';
  }

  raiz.appendChild(bloco(
    '<div class="placar entra">' +
      tile(confirmar.length, 'Para confirmar', 'n', confirmar.length ? 'alerta' : '') +
      tile(deHoje.length, 'Chegam hoje', 'n', 'destaque') +
      tile(proximas.length, 'Próximas', 'n') +
      tile(vivas.length, 'No total', 'n') +
    '</div>' +
    (confirmar.length
      ? '<div class="cx aviso entra entra-1"><h3>' + confirmar.length + ' reserva' +
        (confirmar.length > 1 ? 's esperando' : ' esperando') + ' a sua resposta</h3>' +
        '<p>Toque na reserva para ver a ficha inteira e confirmar. Enquanto você não ' +
        'confirma, a pessoa não tem horário de saída.</p></div>'
      : '') +
    '<div class="cx entra entra-1"><div class="chips" id="res-filtros">' +
      ABAS.map(function (a) {
        return '<button type="button" class="chip' + (a.id === atual.id ? ' on' : '') +
          '" data-resf="' + a.id + '">' + a.nome + ' · ' + a.lista.length + '</button>';
      }).join('') + '</div></div>' +
    (atual.lista.length
      ? '<div class="pessoas">' + atual.lista.map(linha).join('') + '</div>'
      : '<div class="cx" style="margin-top:0"><p>' + atual.vazio + '</p></div>')
  ));

  raiz.querySelectorAll('[data-resf]').forEach(function (b) {
    b.onclick = function () { resFiltro = b.dataset.resf; B12.admDesenhar('reservas'); };
  });
  raiz.querySelectorAll('[data-res]').forEach(function (b) {
    b.onclick = function (ev) {
      /* o WhatsApp mora dentro do botão da linha: o clique dele não pode
         abrir a ficha junto */
      var z = ev.target.closest('[data-zap]');
      if (z) {
        ev.preventDefault();
        var txt = 'Olá, ' + String(z.dataset.nome || '').split(' ')[0] + '! Aqui é a Estação B12, ' +
          'sobre a sua reserva ' + z.dataset.cod + '.';
        window.open('https://wa.me/' + z.dataset.zap + '?text=' + encodeURIComponent(txt), '_blank');
        return;
      }
      B12.fichaReserva(b.dataset.res, function () { B12.admDesenhar('reservas'); });
    };
  });
}


function pNaIlha(raiz) {
  var d = B12.naIlha(), E = B12.EMPRESA;

  function contatos(p) {
    var c = p.contato, b = [];
    if (c.whats) b.push('<button type="button" class="con zap" data-zap="' + c.whats +
      '" data-nome="' + esc(p.nome) + '" data-cod="' + p.cod + '" aria-label="WhatsApp de ' + esc(p.nome) + '">' +
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20zm4.4-6c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.8.9-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.7-1.8c-.2-.5-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 2.9 2.9 0 0 0-.9 2.2 5 5 0 0 0 1.1 2.7 11.5 11.5 0 0 0 4.4 3.9c1.6.7 2.3.7 3.1.6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.2-.3-.2-.5-.3z"/></svg></button>');
    if (c.instagram) b.push('<a class="con insta" href="https://instagram.com/' + c.instagram +
      '" target="_blank" rel="noopener" aria-label="Instagram de ' + esc(p.nome) + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none"/></svg></a>');
    if (c.email) b.push('<a class="con mail" href="mailto:' + c.email + '?subject=' +
      encodeURIComponent('Estação B12 · reserva ' + p.cod) + '" aria-label="E-mail de ' + esc(p.nome) + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6" stroke-linecap="round" stroke-linejoin="round"/></svg></a>');
    return '<div class="cons">' + b.join('') + '</div>';
  }

  function linha(p, marca) {
    var alerta = !p.horaVolta && (p.volta === d.dia || !p.volta);
    return '<div class="pes' + (alerta ? ' alerta' : '') + '">' +
      '<div class="pes-cima"><div><b>' + esc(p.nome) + '</b>' +
        '<span class="pes-cod">' + p.cod + '</span></div>' + contatos(p) + '</div>' +
      '<div class="pes-baixo">' +
        '<span>' + p.pessoas + (p.pessoas > 1 ? ' pessoas' : ' pessoa') +
          (p.criancas ? ' · ' + p.criancas + ' criança' + (p.criancas > 1 ? 's' : '') : '') + '</span>' +
        (marca === 'chegam' ? '<span>chega hoje</span>'
          : '<span>foi ' + B12.dataBR(p.ida) + (p.diasNaIlha ? ' · ' + p.diasNaIlha + (p.diasNaIlha > 1 ? ' dias' : ' dia') + ' na Ilha' : '') + '</span>') +
        (p.volta ? '<span>volta ' + B12.dataBR(p.volta) + (p.horaVolta ? ' às ' + p.horaVolta : '') + '</span>'
                 : '<span class="pend">sem data de volta</span>') +
        (p.pousada ? '<span>' + esc(p.pousada) + '</span>' : '') +
        (p.placa ? '<span>' + p.placa + (p.carroNoPatio ? ' no pátio' : '') + '</span>' : '') +
      '</div>' +
      (alerta ? '<div class="pes-alerta">Ainda não marcou o horário de volta</div>' : '') +
    '</div>';
  }

  function grupo(titulo, lista, marca, vazio) {
    return '<div class="faixa-sec"><div class="tit"><h2>' + titulo + '</h2>' +
      '<span style="font-size:12px;color:var(--gelo-3)">' + lista.length + '</span></div></div>' +
      (lista.length ? '<div class="pessoas">' + lista.map(function (p) { return linha(p, marca); }).join('') + '</div>'
                    : '<div class="cx" style="margin-top:0"><p>' + vazio + '</p></div>');
  }

  raiz.appendChild(bloco(
    '<div class="placar entra">' +
      tile(d.agora.reduce(function (s, p) { return s + p.pessoas; }, 0), 'Na Ilha agora', 'n', 'destaque') +
      tile(d.voltam.reduce(function (s, p) { return s + p.pessoas; }, 0), 'Voltam hoje', 'n') +
      tile(d.chegam.reduce(function (s, p) { return s + p.pessoas; }, 0), 'Chegam hoje', 'n') +
      tile(d.semVolta.length, 'Sem volta marcada', 'n', d.semVolta.length ? 'alerta' : '') +
    '</div>' +
    (d.semVolta.length ? '<div class="cx aviso entra entra-1"><h3>' + d.semVolta.length + ' pessoa' +
      (d.semVolta.length > 1 ? 's ainda não marcaram' : ' ainda não marcou') + ' a volta</h3>' +
      '<p>Toque no WhatsApp de cada uma para perguntar o horário. Ninguém fica na Ilha sem a B12 saber.</p></div>' : '') +
    contasAbertasBloco() +
    grupo('Na Ilha agora', d.agora, 'agora', 'Ninguém na Ilha neste momento.') +
    grupo('Voltam hoje', d.voltam, 'volta', 'Nenhum retorno marcado para hoje.') +
    grupo('Chegam hoje', d.chegam, 'chegam', 'Nenhuma chegada hoje.')
  ));

  raiz.querySelectorAll('[data-zap]').forEach(function (b) {
    b.onclick = function () {
      var txt = 'Olá, ' + b.dataset.nome.split(' ')[0] + '! Aqui é a Estação B12. ' +
        'Sobre a sua reserva ' + b.dataset.cod + ': qual horário você pretende voltar da Ilha hoje?';
      window.open('https://wa.me/' + b.dataset.zap + '?text=' + encodeURIComponent(txt), '_blank');
    };
  });
  raiz.querySelectorAll('[data-receber]').forEach(function (b) {
    b.onclick = function () { B12.formReceber(b.dataset.receber, function () { B12.admDesenhar('volta'); }); };
  });
}


/* -------------------------------------------------------------- BALCÃO
   Quem chega sem reserva. Dois caminhos: atender agora (nasce ficha, viagem
   e código, e vai para a próxima saída) ou só guardar a ficha da pessoa. */
/* ===================================================== FICHA (antigo Balcão)
   O Dhalsin anota tudo no papel. Esta aba substitui o bloco de ficha dele,
   então ela É a ficha: abre com o formulário na cara, sem cartão no meio
   perguntando o que ele quer fazer. Quem atende cinquenta pessoas por dia
   não pode gastar uma batida por atendimento num menu.

   A ordem da tela é a ordem da conversa no balcão:
   1. essa pessoa já reservou? (a fila de esperados, só se houver)
   2. a ficha, para escrever
   3. quem já passou hoje */
function pBalcao(raiz) {
  var hoje = B12.hoje();
  var deHoje = B12.DB.reservas.filter(function (r) {
    return r.origem === 'balcao' && (r.criada || '').slice(0, 10) === hoje; });
  var esp = B12.esperados(hoje);
  function re() { B12.admDesenhar('balcao'); }

  /* ---- 1. já reservou? ---- */
  if (esp.length) {
    /* RECOLHIDO de propósito: a ficha tem de estar na primeira tela. Num dia
       cheio são trinta pessoas esperadas, e elas empurrariam o formulário
       para fora da vista — justamente o que esta aba veio resolver. */
    var b1 = bloco(
      '<details class="cx nota dobra entra"><summary>' +
      '<h3>' + esp.length + ' já reservou para hoje</h3>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>' +
      '<p style="padding-bottom:10px">Se a pessoa na sua frente for uma destas, toque em ' +
      'Chegou — não precisa escrever ficha nova.</p>' +
      '<div class="pessoas">' + esp.map(function (r) {
        return '<div class="pes"><div class="pes-cima"><div><b>' + esc(r.nome) + '</b>' +
          '<span class="pes-cod">' + r.cod + '</span></div>' +
          '<button type="button" class="mini-btn" data-chegou="' + r.id + '">Chegou</button>' +
          '</div><div class="pes-baixo">' +
          (r.hora ? '<span>' + r.hora + '</span>' : '<span>sem hora</span>') +
          '<span>' + (r.pax || 1) + (r.pax > 1 ? ' pessoas' : ' pessoa') + '</span>' +
          (r.placa ? '<span>' + esc(r.placa) + '</span>' : '') + '</div></div>'; }).join('') +
      '</div></details>');
    raiz.appendChild(b1);
    b1.querySelectorAll('[data-chegou]').forEach(function (b) {
      b.onclick = function () {
        var r = B12.marcarChegada(b.dataset.chegou);
        if (r.erro) return alert(r.erro);
        re();
      };
    });
  }

  /* ---- 2. a ficha: a tela É isto ----
     13/11/2026. "Tá meio feio e não muito UI e UX... a ficha do cliente tem
     que estar bem sinalizada ali que é ficha do cliente."

     Eram duas coisas soltas: um título de seção e, embaixo, campos avulsos.
     Em tela larga o painel escorre em colunas de jornal, e a ficha era picada
     em três pedaços — campo de VOLTA no topo da coluna do meio, o total na
     terceira. Agora é UM cartão, com cabeçalho próprio, que atravessa as
     colunas inteiro. Ver .ficha-cartao no estilo.css. */
  var cartao = document.createElement('section');
  cartao.className = 'ficha-cartao';
  cartao.innerHTML =
    '<header class="ficha-topo">' +
      '<span class="ficha-ico" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
        'stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M15 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>' +
        '<path d="M15 3v5h5"/><path d="M8 13h8M8 17h5"/></svg></span>' +
      '<div class="ficha-tit"><b>Ficha do cliente</b>' +
      '<small>Na mesma ordem da ficha de papel</small></div>' +
      '<span class="ficha-selo">NOVA</span>' +
    '</header>';
  raiz.appendChild(cartao);

  var caixa = document.createElement('div');
  caixa.className = 'ficha-caixa';
  cartao.appendChild(caixa);
  B12.formBalcao(function (res) {
    if (!res) return;                 /* fechou sem salvar */
    re(); B12.aposBalcao(res);
  }, caixa);

  /* ---- 3. quem já passou hoje ---- */
  var b3 = bloco(
    '<div class="placar entra" style="margin-top:16px">' +
      tile(deHoje.length, 'Atendidos hoje', 'n', 'destaque') +
      tile(deHoje.reduce(function (s, r) { return s + (r.pax || 1); }, 0), 'Passageiros', 'n') +
      tile(B12.DB.clientes.filter(function (c) {
        return (c.criadoEm || '').slice(0, 10) === hoje; }).length, 'Fichas novas', 'n') +
    '</div>' +
    (deHoje.length
      ? '<div class="pessoas">' + deHoje.map(function (r) {
          var zap = (r.zap || '').replace(/\D/g, '');
          /* 12/11/2026: a linha abre a ficha, e de lá sai o "Corrigir". Antes
             só o botão do WhatsApp era clicável: o atendimento ficava gravado
             e sem conserto. */
          return '<div class="pes toca" data-abrir="' + r.id + '" role="button" tabindex="0">' +
            '<div class="pes-cima"><div><b>' + esc(r.nome) + '</b>' +
            '<span class="pes-cod">' + r.cod + '</span></div>' +
            (zap ? '<div class="cons"><button type="button" class="con zap" data-bzap="' + zap +
              '" data-nome="' + esc(r.nome) + '" data-cod="' + r.cod + '" aria-label="WhatsApp">' +
              '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20zm4.4-6c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.8.9-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.7-1.8c-.2-.5-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 2.9 2.9 0 0 0-.9 2.2 5 5 0 0 0 1.1 2.7 11.5 11.5 0 0 0 4.4 3.9c1.6.7 2.3.7 3.1.6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.2-.3-.2-.5-.3z"/></svg></button></div>' : '') +
            '</div><div class="pes-baixo">' +
            '<span>' + (r.pax || 1) + (r.pax > 1 ? ' pessoas' : ' pessoa') + '</span>' +
            '<span>' + esc(r.destino || '') + '</span>' +
            (r.placa ? '<span>' + r.placa + '</span>' : '') +
            '<span>' + esc(r.situacao) + '</span>' +
            '<span class="pes-corrige">toque para corrigir</span></div></div>'; }).join('') + '</div>'
      : '<div class="cx" style="margin-top:0"><p>Ninguém atendido no balcão hoje ainda.</p></div>') +
    '<div class="ajuda" style="margin:10px 12px 0">De outro dia? Use a busca lá em cima: ' +
    'código, nome, WhatsApp ou placa acham qualquer atendimento, de qualquer data.</div>');
  raiz.appendChild(b3);

  b3.querySelectorAll('[data-bzap]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();            /* o WhatsApp não abre a ficha junto */
      var txt = 'Oi, ' + String(b.dataset.nome || '').split(' ')[0] +
        '! Aqui é da Estação B12. O código da sua viagem é ' + b.dataset.cod + '.';
      window.open('https://wa.me/' + b.dataset.bzap + '?text=' + encodeURIComponent(txt), '_blank');
    };
  });
  b3.querySelectorAll('[data-abrir]').forEach(function (l) {
    function abre() { B12.fichaReserva(l.dataset.abrir, re); }
    l.onclick = abre;
    l.onkeydown = function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abre(); }
    };
  });
}


/* ===================================================== AGENDA (aba Hoje)
   13/10/2026. O Dhalsin anota tudo no papel e pediu um lugar para se
   organizar, com aviso no celular ANTES da hora e o compromisso indo parar
   no Google Agenda dele.

   A tela segue a cabeça de quem abre o app de manhã: primeiro o que está
   atrasado (porque isso dói), depois hoje, depois a semana. O que é "mais
   para a frente" fica recolhido — se aparecesse tudo, a lista de hoje
   sumiria no meio.

   É só do dono: a aba tem `'dono'` no grupo e a coleção está em SO_DO_DONO
   na sincronia. A funcionária não vê compromisso dele nem por engano. */
function pAgenda(raiz) {
  var d = B12.agendaDoDia();
  var hoje = B12.hoje();
  function re() { B12.admDesenhar('agenda'); }

  function quando(t) {
    if (!t.data) return 'sem data';
    var q = t.data === hoje ? 'hoje'
          : t.data === B12.diaMais(hoje, 1) ? 'amanhã'
          : t.data === B12.diaMais(hoje, -1) ? 'ontem'
          : B12.dataBR(t.data);
    return q + (t.hora ? ' às ' + t.hora : '');
  }
  function linha(t, atrasada) {
    return '<div class="tarefa' + (atrasada ? ' atrasada' : '') + (t.feita ? ' feita' : '') +
      '" data-tarefa="' + t.id + '">' +
      '<button type="button" class="tf-check" data-feita="' + t.id + '" ' +
      'aria-label="' + (t.feita ? 'Desmarcar' : 'Marcar como feito') + '">' +
      (t.feita
        ? '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>'
        : '') + '</button>' +
      '<div class="tf-meio">' +
        '<b>' + esc(t.titulo) + '</b>' +
        '<div class="tf-sub">' + quando(t) +
          (t.aviso ? ' · avisa ' + esc(B12.avisoTexto(t.aviso).toLowerCase()) : '') +
          (t.onde ? ' · ' + esc(t.onde) : '') + '</div>' +
        (t.obs ? '<div class="tf-obs">' + esc(t.obs) + '</div>' : '') +
      '</div>' +
      (t.data && !t.feita
        ? '<a class="tf-gc" href="' + B12.tarefaGoogle(t) + '" target="_blank" rel="noopener" ' +
          'title="Pôr no Google Agenda" aria-label="Pôr no Google Agenda">' +
          '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="16" rx="2.5"/>' +
          '<path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M9 14.5l2 2 4-4"/></svg></a>'
        : '') +
      '</div>';
  }
  function grupo(titulo, lista, vazio, atrasada) {
    if (!lista.length && !vazio) return '';
    return '<div class="faixa-sec"><div class="tit"><h2>' + titulo + '</h2>' +
      '<span style="font-size:12px;color:var(--gelo-3)">' + lista.length + '</span></div></div>' +
      (lista.length
        ? '<div class="tarefas">' + lista.map(function (t) { return linha(t, atrasada); }).join('') + '</div>'
        : '<div class="cx" style="margin-top:0"><p>' + vazio + '</p></div>');
  }

  raiz.appendChild(bloco(
    '<div class="placar entra">' +
      tile(d.hoje.length, 'Hoje', 'n', 'destaque') +
      tile(d.atrasadas.length, 'Atrasados', 'n', d.atrasadas.length ? 'alerta' : '') +
      tile(d.semana.length, 'Nos 7 dias', 'n') +
      tile(d.feitas.length, 'Já feitos', 'n') +
    '</div>' +

    '<div style="padding:0 12px"><button type="button" class="btn pri" style="margin-top:0" ' +
    'id="b-tarefa-nova">+ Novo compromisso</button></div>' +

    (B12.avEstado && !B12.avEstado().ligado
      ? '<div class="cx aviso entra entra-1"><h3>O aviso no celular está desligado</h3>' +
        '<p>Sem ele a agenda só avisa com o app aberto. Ligue em ' +
        '<b>Notificações</b> — leva um toque, e aí o lembrete chega com o ' +
        'celular no bolso.</p></div>'
      : '') +

    grupo('Atrasados', d.atrasadas, '', true) +
    grupo('Hoje', d.hoje, 'Nada marcado para hoje.') +
    grupo('Próximos 7 dias', d.semana, '') +
    grupo('Mais para a frente', d.depois, '') +
    (d.feitas.length
      ? '<details class="cx entra" style="margin-top:12px"><summary style="cursor:pointer;' +
        'font-weight:700">Já feitos (' + d.feitas.length + ')</summary>' +
        '<div class="tarefas" style="padding:10px 0 0">' +
        d.feitas.slice(0, 30).map(function (t) { return linha(t); }).join('') + '</div></details>'
      : '')
  ));

  raiz.querySelector('#b-tarefa-nova').onclick = function () { editarTarefa(null); };
  raiz.querySelectorAll('[data-feita]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();
      var t = B12.tarefas().filter(function (x) { return x.id === b.dataset.feita; })[0];
      B12.marcarTarefa(b.dataset.feita, !(t && t.feita));
      re();
    };
  });
  raiz.querySelectorAll('[data-tarefa]').forEach(function (el) {
    el.onclick = function (ev) {
      if (ev.target.closest('[data-feita]') || ev.target.closest('.tf-gc')) return;
      editarTarefa(el.dataset.tarefa);
    };
  });

  function editarTarefa(id) {
    var t = id ? B12.tarefas().filter(function (x) { return x.id === id; })[0] : null;
    var novo = !t;
    t = t || { titulo:'', data: hoje, hora:'09:00', minutos:60, aviso:60,
               tipo:'compromisso', onde:'', obs:'' };
    B12.folha({
      titulo: novo ? 'Novo compromisso' : t.titulo,
      sub: 'Entra na sua agenda e avisa no seu celular',
      corpo:
        B12.f_campo('O que é', 'titulo', { valor: t.titulo, max: 70, obrig: true,
          dica: 'Vistoria da lancha na Marinha' }) +
        '<div class="par">' +
          '<div>' + B12.f_campo('Dia', 'data', { tipo:'date', valor: t.data, obrig: true }) + '</div>' +
          '<div>' + B12.f_campo('Hora', 'hora', { tipo:'time', valor: t.hora }) + '</div>' +
        '</div>' +
        '<div class="par">' +
          '<div>' + B12.f_lista('Quanto dura', 'minutos',
            [['30','30 minutos'], ['60','1 hora'], ['120','2 horas'], ['240','4 horas'],
             ['480','o dia todo']], String(t.minutos || 60)) + '</div>' +
          '<div>' + B12.f_lista('Avisar', 'aviso',
            B12.AVISOS.map(function (a) { return [String(a[0]), a[1]]; }),
            String(t.aviso == null ? 60 : t.aviso)) + '</div>' +
        '</div>' +
        B12.f_lista('Tipo', 'tipo', B12.TIPOS_TAREFA, t.tipo || 'compromisso') +
        B12.f_campo('Onde', 'onde', { valor: t.onde, max: 60, dica: 'opcional' }) +
        '<label for="c-obs">Observação</label>' +
        '<textarea' + B12.SEM_AUTO + ' id="c-obs" name="obs" rows="3" maxlength="400">' + esc(t.obs || '') + '</textarea>' +
        '<div class="ajuda">O aviso chega no seu celular mesmo com o app fechado, desde que ' +
        'a notificação esteja ligada. Depois de salvar aparece o botão de pôr no Google Agenda.</div>',
      extra: novo ? '' : '<button type="button" class="btn sec" id="b-tf-google">Pôr no Google Agenda</button>' +
        '<button type="button" class="btn sec" id="b-tf-ics">Baixar para outro calendário</button>' +
        '<button type="button" class="btn sec" id="b-tf-apagar">Apagar</button>',
      aoSalvar: function (dd) {
        var tit = String(dd.titulo || '').trim();
        if (!tit) return { erro: 'Escreva o que é.', campo: 'titulo' };
        if (!dd.data) return { erro: 'Escolha o dia.', campo: 'data' };
        var salvo = {
          id: id || '', titulo: tit, data: dd.data, hora: dd.hora || '09:00',
          minutos: Number(dd.minutos) || 60, aviso: Number(dd.aviso) || 0,
          tipo: dd.tipo || 'compromisso', onde: String(dd.onde || '').trim(),
          obs: String(dd.obs || '').trim(),
          feita: t.feita || false, criada: t.criada
        };
        B12.salvarTarefa(salvo);
        re();
        return { ok: true };
      }
    });
    if (!novo) {
      var g = document.getElementById('b-tf-google');
      if (g) g.onclick = function () { window.open(B12.tarefaGoogle(t), '_blank'); };
      var i = document.getElementById('b-tf-ics');
      if (i) i.onclick = function () { B12.tarefaICS(t); };
      var ap = document.getElementById('b-tf-apagar');
      if (ap) ap.onclick = function () {
        if (!confirm('Apagar “' + t.titulo + '”?')) return;
        B12.apagarTarefa(t.id); B12.fecharFolha(); re();
      };
    }
  }
}


/* ================================================== QUEM VOLTA (aba Hoje)
   A pergunta que o Dhalsin faz todo fim de tarde: quem está na Ilha e volta
   nos próximos dias? Daqui ele monta os horários e manda o WhatsApp. */
function pVolta(raiz) {
  var hoje = B12.hoje(), DIAS = 10, dias = [];
  for (var i = 0; i < DIAS; i++) {
    var d = B12.diaMais(hoje, i), n = B12.naIlha(d) || {};
    var volta = (n.voltam || []);
    if (volta.length) dias.push({ dia:d, gente:volta,
      pessoas: volta.reduce(function (t, p) { return t + (p.pessoas || 1); }, 0),
      temHorario: B12.saidasDoDia(d, 'volta').length > 0 });
  }
  var totalPessoas = dias.reduce(function (t, x) { return t + x.pessoas; }, 0);
  var semHorario = dias.filter(function (x) { return !x.temHorario; }).length;

  function quando(d) {
    return d === hoje ? 'Hoje' : d === B12.diaMais(hoje, 1) ? 'Amanhã' : B12.dataBR(d);
  }

  raiz.appendChild(bloco(
    '<div class="placar entra">' +
      tile(totalPessoas, 'Voltam em 10 dias', 'n', 'destaque') +
      tile(dias.length, 'Dias com volta', 'n') +
      tile(semHorario, 'Dias sem horário', 'n', semHorario ? 'alerta' : '') +
    '</div>' +
    /* 24/11/2026, "isso não precisa ter": saíram o "Como funciona esta tela" e
       o cartão verde de tudo-certo. O primeiro ensinava, toda vez, uma tela
       que ele usa todo fim de tarde; o segundo gastava um cartão inteiro para
       dizer que não havia nada a fazer. Quem lê isto é uma pessoa só, e ela
       já sabe. O aviso de FALTA continua — esse muda o que ele faz hoje.

       O recado da notificação também saiu, e saiu porque deixou de ser
       verdade: o push agora vai para UMA pessoa, pela ficha dela. */
    (semHorario
      ? '<div class="cx aviso entra entra-1"><h3>Falta montar horário</h3>' +
        '<p>Tem gente com volta marcada em <b>' + semHorario + ' dia' + (semHorario > 1 ? 's' : '') +
        '</b> sem nenhum horário de retorno aberto. Enquanto não abrir, o app do turista não ' +
        'mostra a que horas ele volta.</p></div>'
      : '') +

    (dias.length
      ? dias.map(function (x, i) {
          var zaps = x.gente.map(function (p) { return p.contato && p.contato.whats; })
                            .filter(Boolean);
          var mails = x.gente.filter(function (p) {
            return p.clienteId && p.contato && p.contato.email &&
                   p.contato.email.indexOf('@') > 0; });
          return '<div class="cx entra entra-' + Math.min(i + 2, 6) + '">' +
            '<div class="cx-topo"><h3>' + quando(x.dia) + ' · ' + x.pessoas + ' pessoa' +
            (x.pessoas > 1 ? 's' : '') + '</h3>' +
            '<button class="mini-btn" data-horarios="' + x.dia + '">' +
            (x.temHorario ? 'Mudar horários' : 'Montar horários') + '</button></div>' +
            (x.temHorario
              ? '<div class="horas" style="margin:8px 0 2px">' +
                B12.saidasDoDia(x.dia, 'volta').map(function (sa) {
                  return '<span class="hchip on">' + sa.hora + '</span>'; }).join('') + '</div>'
              : '<div class="ajuda" style="margin:6px 0 2px">nenhum horário de retorno aberto</div>') +
            '<div class="pessoas" style="margin-top:8px">' + x.gente.map(function (p) {
              var z = (p.contato && p.contato.whats) || '';
              return '<div class="pes"><div class="pes-cima"><div><b>' + esc(p.nome) + '</b>' +
                '<span class="pes-cod">' + p.cod + '</span></div>' +
                (z ? '<div class="cons"><button type="button" class="con zap" data-vzap="' + z +
                  '" data-nome="' + esc(p.nome) + '" data-dia="' + x.dia + '" ' +
                  'aria-label="Avisar ' + esc(p.nome) + ' no WhatsApp">WhatsApp</button></div>' : '') +
                '</div><div class="pes-baixo">' +
                '<span>' + (p.pessoas || 1) + (p.pessoas > 1 ? ' pessoas' : ' pessoa') + '</span>' +
                (p.pousada ? '<span>' + esc(p.pousada) + '</span>' : '') +
                (p.placa ? '<span>' + esc(p.placa) + '</span>' : '') +
                (p.horaVolta ? '<span>volta ' + p.horaVolta + '</span>' : '') +
                '</div></div>'; }).join('') + '</div>' +
            (x.temHorario
              ? '<div class="avisar-fila">' +
                  (zaps.length
                    ? '<button type="button" class="btn sec peq" data-avisar="' + x.dia + '">' +
                      'WhatsApp · ' + zaps.length + '</button>' : '') +
                  (mails.length
                    ? '<button type="button" class="btn sec peq" data-mail="' + x.dia + '">' +
                      'E-mail · ' + mails.length + '</button>' : '') +
                '</div>' +
                (!zaps.length && !mails.length
                  ? '<div class="ajuda" style="margin-top:8px">Ninguém deste dia tem ' +
                    'WhatsApp nem e-mail no cadastro.</div>' : '')
              : '<div class="ajuda" style="margin-top:8px">Monte os horários primeiro — ' +
                'o aviso leva a hora do barco dentro.</div>') +
            '</div>'; }).join('')
      /* a tela vazia continua dizendo por que está vazia — senão parece
         defeito —, mas numa linha, não num cartão inteiro */
      : '<div class="ajuda entra entra-2" style="text-align:center;padding:22px 16px">' +
        'Ninguém volta nos próximos 10 dias. Quando alguém viajar com data de volta ' +
        'marcada, o dia aparece aqui sozinho.</div>')
  ));

  raiz.querySelectorAll('[data-horarios]').forEach(function (b) {
    b.onclick = function () {
      B12.formHorariosDia(b.dataset.horarios, function () { B12.admDesenhar('volta'); });
    };
  });
  raiz.querySelectorAll('[data-vzap]').forEach(function (b) {
    b.onclick = function () {
      B12.abrirWhats(b.dataset.vzap, textoVolta(b.dataset.nome, b.dataset.dia));
    };
  });
  raiz.querySelectorAll('[data-mail]').forEach(function (b) {
    b.onclick = function () {
      var dia = b.dataset.mail;
      var gente = ((B12.naIlha(dia) || {}).voltam || []).filter(function (p) {
        return p.clienteId && p.contato && p.contato.email &&
               p.contato.email.indexOf('@') > 0; });
      if (!gente.length) return B12.aviso('Ninguém deste dia tem e-mail no cadastro.');
      var qd = dia === B12.hoje() ? 'hoje'
             : dia === B12.diaMais(B12.hoje(), 1) ? 'amanhã' : 'dia ' + B12.dataBR(dia);
      B12.folha({
        titulo: 'E-mail para quem volta ' + qd,
        sub: gente.length + (gente.length > 1 ? ' pessoas com e-mail' : ' pessoa com e-mail'),
        corpo:
          B12.f_campo('Assunto', 'titulo', { valor: 'Seu retorno da Ilha do Mel · ' +
            B12.dataBR(dia), max: 90, obrig: true }) +
          '<label for="c-texto">Mensagem</label>' +
          '<textarea' + B12.SEM_AUTO + ' id="c-texto" name="texto" rows="7" maxlength="1200">' +
          /* a MESMA mensagem padrão do WhatsApp — não uma versão de e-mail
             escrita à parte. Uma empresa, um recado (24/11/2026). */
          esc(B12.recadoDeVolta(dia).texto) + '</textarea>' +
          '<div class="ajuda">Cada pessoa recebe com o próprio nome. Vai só para quem ' +
          'está voltando neste dia.</div>' +
          '<div class="lista" style="margin-top:10px">' + gente.map(function (p) {
            return '<div class="linha"><div class="d"><b>' + esc(p.nome) + '</b>' +
              '<small>' + esc(p.contato.email) + '</small></div></div>'; }).join('') + '</div>',
        acao: 'Mandar o e-mail',
        aoSalvar: function (d) {
          var t = String(d.titulo || '').trim(), m = String(d.texto || '').trim();
          if (!t) return { erro: 'Escreva o assunto.', campo: 'titulo' };
          if (!m) return { erro: 'Escreva a mensagem.', campo: 'texto' };
          B12.emailEnviar({ titulo: t, texto: m, para: 'escolhidos',
            ids: gente.map(function (p) { return p.clienteId; }) })
            .then(function (r) {
              if (r.erro) return B12.aviso(r.erro, 'ruim');
              B12.aviso(r.enviados + (r.enviados === 1 ? ' e-mail enviado.' : ' e-mails enviados.') +
                (r.falhas ? ' ' + r.falhas + ' não saíram.' : ''), 'bom');
            });
          return { ok: true };
        }
      });
    };
  });
  raiz.querySelectorAll('[data-avisar]').forEach(function (b) {
    b.onclick = function () {
      var dia = b.dataset.avisar;
      var gente = (B12.naIlha(dia) || {}).voltam || [];
      /* um a um: o navegador bloqueia abrir vinte abas de uma vez, e cada
         mensagem leva o nome da pessoa */
      B12.filaWhats(gente.filter(function (p) { return p.contato && p.contato.whats; })
        .map(function (p) {
          return { zap: p.contato.whats, nome: p.nome, texto: textoVolta(p.nome, dia) };
        }));
    };
  });
}

/* 24/11/2026 — ERRO MEU, e ele achou testando de verdade.

   Eu criei a mensagem padrão da B12 (B12.recadoDeVolta, o texto que ELE
   escreveu e colou aqui) e liguei ela só nos blocos "Voltam hoje / amanhã"
   da tela Hoje. Esta tela, "Quem volta", continuou mandando um texto curto
   improvisado que eu tinha escrito antes — "Os horários de retorno dia
   26/11/2026 são: 09:30 · 12:00…".

   Resultado: DUAS mensagens de retorno diferentes no mesmo app, e a que
   saía dependia de por qual tela ele passou. Ele mandou um teste e viu a
   errada.

   Agora existe UMA. Esta função só acrescenta o "Oi, Fulano!" quando o
   recado vai para uma pessoa — no grupo ele sai sem nome. */
function textoVolta(nome, dia) {
  var rec = B12.recadoDeVolta(dia);
  var pri = String(nome || '').trim().split(' ')[0];
  return (pri ? 'Oi, ' + pri + '!\n\n' : '') + rec.texto;
}

/* Abrir vinte conversas de uma vez não funciona: o navegador bloqueia. Uma de
   cada vez, com o Dhalsin apertando — é mais lento e é o que de fato envia. */
/* 24/11/2026. A fila antiga usava confirm() e dizia "Enviado para Fulano" —
   e isso era MENTIRA: o app só tinha ABERTO a conversa. Quem aperta enviar é
   ele, e muita vez a aba fecha sem enviar nada. Dizer "enviado" faz ele
   riscar da cabeça alguém que nunca recebeu.

   Agora é um painel na tela: a lista inteira, quem já foi, quem falta, e
   dois botões por pessoa — "Abrir" e "já mandei". A conta só anda quando ELE
   diz que mandou. */
B12.filaWhats = function (lista, aoFechar) {
  if (!lista || !lista.length) return;
  var feitos = {};

  var f = document.createElement('div');
  f.className = 'folha';
  function desenhar() {
    var n = Object.keys(feitos).length;
    f.innerHTML = '<div class="folha-fundo"></div><div class="folha-cx">' +
      '<div class="folha-alca"></div>' +
      '<div class="folha-topo"><div><h3>Mandar no WhatsApp</h3>' +
      '<p>' + n + ' de ' + lista.length + ' · ' + (lista.length - n) + ' faltando</p></div>' +
      '<button type="button" class="folha-x" aria-label="Fechar">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
      'stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="folha-corpo">' +
      '<div class="ajuda" style="margin-bottom:12px">O app abre a conversa com o texto pronto. ' +
      '<b>Apertar enviar é com você</b> — depois volte aqui e marque <b>já mandei</b>.</div>' +
      '<div class="va-lista">' + lista.map(function (p, i) {
        return '<div class="va-linha' + (feitos[i] ? ' feito' : '') + '">' +
          '<span class="va-nome"><b>' + esc(p.nome) + '</b>' +
          '<small>' + (feitos[i] ? 'já mandei' : 'falta mandar') + '</small></span>' +
          '<div class="va-bts">' +
          '<button type="button" class="mini-btn" data-fw-abrir="' + i + '">Abrir</button>' +
          '<button type="button" class="mini-btn" data-fw-ok="' + i + '">' +
          (feitos[i] ? 'desmarcar' : 'já mandei') + '</button>' +
          '</div></div>';
      }).join('') + '</div></div>' +
      '<div class="folha-pe"><button type="button" class="btn pri" style="margin-top:0" ' +
      'id="fw-fim">' + (n >= lista.length ? 'Pronto, todos avisados' : 'Fechar') + '</button></div>' +
      '</div>';
    f.querySelector('.folha-x').onclick = fechar;
    f.querySelector('.folha-fundo').onclick = fechar;
    f.querySelector('#fw-fim').onclick = fechar;
    f.querySelectorAll('[data-fw-abrir]').forEach(function (b) {
      b.onclick = function () {
        var p = lista[+b.dataset.fwAbrir];
        B12.abrirWhats(p.zap, p.texto);
        feitos[+b.dataset.fwAbrir] = true;   /* abriu: marca, e ele desmarca se não mandou */
        desenhar();
      };
    });
    f.querySelectorAll('[data-fw-ok]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.dataset.fwOk;
        if (feitos[i]) delete feitos[i]; else feitos[i] = true;
        desenhar();
      };
    });
  }
  function fechar() {
    f.remove(); document.body.style.overflow = '';
    /* devolve os números que ELE marcou como mandados: quem chamou usa isso
       para riscar da lista de pendentes (24/11/2026) */
    if (typeof aoFechar === 'function') {
      aoFechar(Object.keys(feitos).map(function (i) { return lista[+i].zap; }));
    }
  }
  document.body.appendChild(f);
  document.body.style.overflow = 'hidden';
  desenhar();
};

/* ===================================================== MARINHEIROS
   Ficha curta. Ele não entra no app: recebe a escala pelo WhatsApp. */
function pMarinheiros(raiz) {
  var lista = B12.DB.marinheiros || [];
  var ativos = lista.filter(function (m) { return m.ativo !== false; });
  var hoje = B12.hoje(), em30 = B12.diaMais(hoje, 30);
  var vencendo = lista.filter(function (m) { return m.venceEm && m.venceEm <= em30; });

  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>Quem pilota</h3>' +
    '<p>O marinheiro não entra no app. A ficha fica aqui e a escala do dia vai para o ' +
    'WhatsApp dele com um toque. Para o turista, só o nome aparece.</p>' +
    '<button type="button" class="btn pri" id="b-mar-novo">+ Novo marinheiro</button></div>' +

    (vencendo.length
      ? '<div class="cx aviso entra entra-1"><h3>Habilitação vencendo</h3><p>' +
        vencendo.map(function (m) {
          return esc(m.nome) + ' — ' + (m.venceEm < hoje ? 'venceu' : 'vence') + ' em ' + B12.dataBR(m.venceEm);
        }).join('<br>') + '</p></div>'
      : '') +

    '<div class="faixa-sec"><div class="tit"><h2>Fichas</h2></div></div>' +
    (lista.length
      ? '<div class="pessoas">' + lista.map(function (m) {
          var z = (m.whats || '').replace(/\D/g, '');
          return '<div class="pes" data-mar="' + m.id + '"><div class="pes-cima">' +
            '<div><b>' + esc(m.nome) + '</b>' +
            (m.ativo === false ? '<span class="pes-cod">fora da ativa</span>' : '') + '</div>' +
            (z ? '<div class="cons"><button type="button" class="con zap" data-marzap="' + z +
              '" data-nome="' + esc(m.nome) + '" aria-label="Mandar a escala para ' + esc(m.nome) + '">Escala</button></div>' : '') +
            '</div><div class="pes-baixo">' +
            (m.doc ? '<span>' + esc(m.doc) + '</span>' : '<span>sem habilitação na ficha</span>') +
            (m.venceEm ? '<span>vence ' + B12.dataBR(m.venceEm) + '</span>' : '') +
            (m.obs ? '<span>' + esc(m.obs) + '</span>' : '') +
            '</div></div>'; }).join('') + '</div>'
      : '<div class="cx" style="margin-top:0"><p>Nenhum marinheiro cadastrado ainda.</p></div>') +
    '<div class="ajuda" style="margin:10px 12px">' + ativos.length + ' na ativa.</div>'
  ));

  function re() { B12.admDesenhar('marinheiros'); }
  raiz.querySelector('#b-mar-novo').onclick = function () { B12.fichaMarinheiro(null, re); };
  raiz.querySelectorAll('[data-mar]').forEach(function (el) {
    el.onclick = function (ev) {
      if (ev.target.closest('[data-marzap]')) return;
      B12.fichaMarinheiro(el.dataset.mar, re);
    };
  });
  raiz.querySelectorAll('[data-marzap]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();
      var hj = B12.hoje();
      var idas = B12.saidasDoDia(hj, 'ida'), voltas = B12.saidasDoDia(hj, 'volta');
      function tira(l) { return l.length ? l.map(function (s) { return s.hora; }).join(' · ') : '—'; }
      B12.abrirWhats(b.dataset.marzap,
        'Escala de hoje · Estação B12\n\n' +
        'Saídas: ' + tira(idas) + '\n' +
        'Retornos: ' + tira(voltas) + '\n\n' +
        'Lotação da lancha: ' + B12.CAPACIDADE + ' passageiros.');
    };
  });
}


/* ====================================================== AVISOS AO CLIENTE
   O que chega no celular de quem instalou. Três motivos que se repetem (fim
   de semana, ondas, evento) e um campo livre. O texto nasce pronto e o
   Dhalsin corrige antes de mandar — nunca sai nada sem ele ler. */
var AVISO_RASCUNHO = null;

function pAvisos(raiz) {
  var A = B12.DB.ajustes;
  A.avisosCliente = A.avisosCliente || { fds:true, ondas:false, eventos:true, hora:'09:00' };
  var eventos = (A.eventos || []);
  var hoje = B12.hoje();
  var futuros = eventos.filter(function (e) { return e.dia >= hoje; })
                       .sort(function (a, b) { return a.dia < b.dia ? -1 : 1; });

  /* 12/11/2026 — blocoAvisos estava escrito e nunca era desenhado: o dono não
     tinha, em NENHUMA tela, o botão que liga o aviso no PRÓPRIO celular. A
     Agenda mandava ele "ligar em Notificações" e aqui só havia o envio para
     cliente. Agora o primeiro cartão desta aba é o dele. */
  blocoAvisos(raiz);

  raiz.appendChild(bloco(
    '<div class="cx entra"><h3>O que chega no celular do cliente</h3>' +
    '<p>Quem instalou o app e aceitou receber aviso. O texto sai daqui e você lê antes ' +
    'de mandar — nada é enviado sozinho sem a sua leitura.</p></div>' +

    '<div class="placar entra entra-1" id="ap-placar">' +
      tile(0, 'Aparelhos com aviso', 'n', 'destaque') +
      tile(0, 'Instalados', 'n') +
      tile(0, 'Ativos em 7 dias', 'n') +
    '</div>' +
    '<div class="ajuda" id="ap-nota" style="margin:-4px 12px 10px">conferindo na nuvem…</div>' +

    '<div class="faixa-sec"><div class="tit"><h2>Mandar um aviso</h2></div></div>' +
    '<div class="cx entra entra-2"><div class="chips" id="av-motivos">' +
      '<button type="button" class="chip" data-motivo="fds">Previsão do fim de semana</button>' +
      '<button type="button" class="chip" data-motivo="ondas">Ondas para o surf</button>' +
      '<button type="button" class="chip" data-motivo="evento">Evento ou festival</button>' +
      '<button type="button" class="chip" data-motivo="livre">Escrever do zero</button>' +
    '</div>' +
    '<label for="av-tit" style="margin-top:12px">Título</label>' +
    '<input id="av-tit" maxlength="48" placeholder="aparece em negrito no celular">' +
    '<label for="av-txt">Mensagem</label>' +
    '<textarea' + B12.SEM_AUTO + ' id="av-txt" rows="4" maxlength="180" placeholder="duas linhas bastam"></textarea>' +
    '<div class="ajuda" id="av-conta">0 de 180</div>' +
    /* dois canais, o mesmo texto. Push chega em quem instalou; e-mail chega
       em quem deu o endereço — públicos diferentes, e ele escolhe. */
    '<div class="canais"><span class="canais-rot">Mandar por</span>' +
      '<button type="button" class="canal on" data-canal="push">' +
      '<b>Aviso no celular</b><small id="n-push">quem instalou o app</small></button>' +
      '<button type="button" class="canal" data-canal="email">' +
      '<b>E-mail</b><small id="n-email">' + B12.emailLista().length +
      ' com e-mail e autorização</small></button></div>' +
    '<button type="button" class="btn pri" id="av-mandar">Mandar para todos os clientes</button>' +
    '<button type="button" class="btn sec" id="av-eu">Mandar só para mim (teste)</button>' +
    '<div class="ajuda">Teste primeiro no seu. O que sair para todos não volta atrás. ' +
    'Por e-mail, só recebe quem autorizou — e todo e-mail leva link de descadastro.</div></div>' +

    '<div class="faixa-sec"><div class="tit"><h2>Eventos e festivais</h2>' +
    '<button class="mini-btn" id="av-novo-ev">+ Novo</button></div>' +
    '<p style="font-size:12.5px;color:var(--gelo-3);padding-bottom:8px">O que está marcado na ' +
    'Ilha e em Pontal. Vira aviso com um toque, e aparece na tela do cliente.</p></div>' +
    (futuros.length
      ? '<div class="lista">' + futuros.map(function (e) {
          return '<div class="linha" data-ev="' + e.id + '"><span class="tag">' +
            B12.dataBR(e.dia).slice(0, 5) + '</span><div class="d"><b>' + esc(e.nome) + '</b>' +
            '<small>' + esc(e.onde || 'Ilha do Mel') + (e.obs ? ' · ' + esc(e.obs) : '') + '</small></div>' +
            '<button type="button" class="mini-btn" data-ev-avisar="' + e.id + '">Avisar</button></div>';
        }).join('') + '</div>'
      : '<div class="cx" style="margin-top:0"><p>Nenhum evento marcado. Toque em “+ Novo” para ' +
        'colocar o próximo festival, feriado ou show.</p></div>') +

    '<div class="faixa-sec"><div class="tit"><h2>Quando alguém instala o app</h2></div>' +
    '<p style="font-size:12.5px;color:var(--gelo-3);padding-bottom:8px">O app conta os ' +
    'aparelhos sozinho. Ligue para receber um aviso no seu celular quando gente nova ' +
    'instalar — é o sinal de que a divulgação está funcionando.</p></div>' +
    '<div class="cx entra entra-3">' +
      linhaChave('instalou', 'Avisar quando instalarem', 'uma vez por dia, com o total do dia',
        A.avisosCliente.instalou) +
    '</div>' +

    '<div class="faixa-sec"><div class="tit"><h2>Avisos automáticos</h2></div>' +
    '<p style="font-size:12.5px;color:var(--gelo-3);padding-bottom:8px">Quando ligado, o app ' +
    'prepara o texto e avisa VOCÊ para conferir e disparar. Nunca sai sozinho.</p></div>' +
    '<div class="cx entra entra-3">' +
      linhaChave('fds', 'Previsão do fim de semana', 'toda quinta, de manhã', A.avisosCliente.fds) +
      linhaChave('ondas', 'Ondas boas para o surf', 'quando o mar fica surfável', A.avisosCliente.ondas) +
      linhaChave('eventos', 'Véspera de evento', 'um dia antes do que está na lista', A.avisosCliente.eventos) +
    '</div>'
  ));

  /* ---- contagem de aparelhos, da nuvem ---- */
  var nota = raiz.querySelector('#ap-nota');
  B12.apContagem().then(function (r) {
    var pl = raiz.querySelector('#ap-placar');
    if (!pl) return;
    if (r.erro) {
      nota.textContent = r.erro === 'semLogin'
        ? 'Entre na nuvem (aba Dados) para ver a contagem — ela mora no banco, não no aparelho.'
        : r.erro === 'semNuvem' ? 'A nuvem ainda não está ligada neste app.'
        : 'Não consegui falar com a nuvem agora. Tente de novo com internet.';
      return;
    }
    var n = r.n;
    pl.innerHTML =
      tile(n.com_avisos || 0, 'Aparelhos com aviso', 'n', 'destaque') +
      tile(n.instalados || 0, 'Instalados', 'n') +
      tile(n.ativos_7 || 0, 'Ativos em 7 dias', 'n');
    B12.animarPlacar(pl);
    nota.innerHTML = (n.total || 0) + ' aparelhos já abriram o app · ' + (n.novos_7 || 0) +
      ' novos nos últimos 7 dias. <b>É estimativa, não censo:</b> quem limpa os dados do ' +
      'navegador conta de novo, e quem apaga o app não dá baixa.';
  });

  /* ---- montar o texto ---- */
  var cTit = raiz.querySelector('#av-tit'), cTxt = raiz.querySelector('#av-txt');
  var conta = raiz.querySelector('#av-conta');
  function contar() { conta.textContent = (cTxt.value || '').length + ' de 180'; }

  /* O rascunho sobrevive ao redesenho. Sem isto, a sincronia chega no meio da
     digitação, a tela se refaz e o texto que ele acabou de escrever some —
     foi assim que já se perdeu reserva no app da Melissa. */
  function guardar() {
    AVISO_RASCUNHO = { titulo: cTit.value, texto: cTxt.value, motivo: motivoAtual };
  }
  var motivoAtual = AVISO_RASCUNHO && AVISO_RASCUNHO.motivo || '';
  if (AVISO_RASCUNHO) {
    cTit.value = AVISO_RASCUNHO.titulo || '';
    cTxt.value = AVISO_RASCUNHO.texto || '';
    /* o campo preenchido pelo próprio app também marca o defaultValue, senão
       `formularioSujo()` acha que está sujo para sempre e nada mais sincroniza */
    cTit.defaultValue = cTit.value; cTxt.defaultValue = cTxt.value;
    if (motivoAtual) {
      var m0 = raiz.querySelector('[data-motivo="' + motivoAtual + '"]');
      if (m0) m0.classList.add('on');
    }
  }
  contar();
  cTit.oninput = guardar;
  cTxt.oninput = function () { contar(); guardar(); };

  raiz.querySelectorAll('[data-motivo]').forEach(function (b) {
    b.onclick = function () {
      raiz.querySelectorAll('[data-motivo]').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      motivoAtual = b.dataset.motivo;
      var m = B12.textoAviso(motivoAtual);
      cTit.value = m.titulo; cTxt.value = m.texto;
      cTit.defaultValue = cTit.value; cTxt.defaultValue = cTxt.value;
      contar(); guardar();
    };
  });

  var CANAL = 'push';
  raiz.querySelectorAll('[data-canal]').forEach(function (b) {
    b.onclick = function () {
      raiz.querySelectorAll('[data-canal]').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      CANAL = b.dataset.canal;
      raiz.querySelector('#av-mandar').textContent = CANAL === 'email'
        ? 'Mandar e-mail para ' + B12.emailLista().length + ' clientes'
        : 'Mandar para todos os clientes';
    };
  });

  raiz.querySelector('#av-eu').onclick = function () { disparar(true); };
  raiz.querySelector('#av-mandar').onclick = function () { disparar(false); };

  function disparar(soEu) {
    var t = (cTit.value || '').trim(), x = (cTxt.value || '').trim();
    if (!t || !x) return alert('Escreva o título e a mensagem antes de mandar.');

    if (CANAL === 'email') {
      var quantos = B12.emailLista().length;
      var meu = '';
      if (soEu) {
        meu = prompt('Para qual e-mail mando o teste?', '');
        if (!meu) return;
      } else if (!confirm('Mandar e-mail para ' + quantos + ' clientes?\n\n' + t +
        '\n\nSó recebe quem autorizou. Isso não volta atrás.')) return;
      B12.emailEnviar({ titulo:t, texto:x, para: soEu ? 'eu' : 'clientes', meuEmail: meu })
        .then(function (r) {
          if (r && r.ok && !soEu) { AVISO_RASCUNHO = null; re(); }
          alert(r && r.ok
            ? (soEu ? 'E-mail de teste enviado.' : r.enviados + ' e-mails enviados' +
               (r.falhas ? ' · ' + r.falhas + ' falharam' : '') + '.')
            : 'Não consegui enviar. ' + ((r && r.erro) || ''));
        });
      return;
    }

    if (!soEu && !confirm('Mandar aviso no celular para TODOS os clientes?\n\n' + t + '\n' + x +
      '\n\nIsso não volta atrás.')) return;
    B12.avEnviar({ titulo:t, texto:x, para: soEu ? 'eu' : 'turista' }).then(function (r) {
      if (r && r.ok && !soEu) { AVISO_RASCUNHO = null; re(); }
      alert(r && r.ok ? (soEu ? 'Saiu para o seu celular.' : 'Enviado para ' + (r.enviados || 0) + ' aparelhos.')
                      : 'Não consegui enviar agora. ' + ((r && r.erro) || ''));
    });
  }

  /* ---- eventos ---- */
  function re() { B12.admDesenhar('avisos'); }
  raiz.querySelector('#av-novo-ev').onclick = function () { B12.fichaEvento(null, re); };
  raiz.querySelectorAll('[data-ev]').forEach(function (el) {
    el.onclick = function (ev) {
      if (ev.target.closest('[data-ev-avisar]')) return;
      B12.fichaEvento(el.dataset.ev, re);
    };
  });
  raiz.querySelectorAll('[data-ev-avisar]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();
      var e = (B12.DB.ajustes.eventos || []).filter(function (x) { return x.id === b.dataset.evAvisar; })[0];
      if (!e) return;
      var m = B12.textoAviso('evento', e);
      cTit.value = m.titulo; cTxt.value = m.texto; contar();
      cTit.scrollIntoView({ block:'center', behavior:'smooth' });
    };
  });

  /* ---- chaves dos automáticos ---- */
  raiz.querySelectorAll('[data-chave]').forEach(function (b) {
    b.onclick = function () {
      var k = b.dataset.chave;
      A.avisosCliente[k] = !A.avisosCliente[k];
      B12.salvar(); re();
    };
  });
}

function linhaChave(k, titulo, sub, ligado) {
  return '<div class="lin-chave"><div><b>' + titulo + '</b><small>' + sub + '</small></div>' +
    '<button type="button" class="chave' + (ligado ? ' on' : '') + '" data-chave="' + k + '" ' +
    'role="switch" aria-checked="' + (!!ligado) + '" aria-label="' + titulo + '">' +
    '<i></i><span>' + (ligado ? 'Ligado' : 'Desligado') + '</span></button></div>';
}

/* O texto nasce pronto, com o dado de verdade dentro. */
B12.textoAviso = function (motivo, extra) {
  var hoje = B12.hoje();
  if (motivo === 'fds') {
    return { titulo: 'O fim de semana na Ilha',
      texto: 'A previsão para sábado e domingo está no app. Dê uma olhada e, se o tempo ' +
             'ajudar, reserve sua travessia — os horários de mais movimento enchem primeiro.' };
  }
  if (motivo === 'ondas') {
    var m = (B12.mar7 && B12.mar7()) || [];
    var bom = m.filter(function (d) { return d.nota && d.nota.bom && d.dia >= hoje; })[0];
    return { titulo: bom ? 'Entrou swell na Ilha' : 'Como está o mar',
      texto: bom
        ? 'Dia ' + B12.dataBR(bom.dia).slice(0, 5) + ' o mar dá ' +
          bom.altura.toFixed(1).replace('.', ',') + ' m com ' + Math.round(bom.periodo) +
          ' s de período — ' + bom.nota.txt.toLowerCase() + '. Quem quiser pegar, a B12 ' +
          'atravessa a partir das 08h30.'
        : 'A previsão de ondas dos próximos dias está no app. Qualquer coisa, chame no WhatsApp.' };
  }
  if (motivo === 'evento') {
    var e = extra || ((B12.DB.ajustes.eventos || []).filter(function (x) { return x.dia >= hoje; })[0]);
    if (!e) return { titulo:'Tem evento na Ilha', texto:'Cadastre o evento na lista abaixo para o texto nascer pronto.' };
    return { titulo: e.nome,
      texto: B12.dataBR(e.dia).slice(0, 5) + ' em ' + (e.onde || 'Ilha do Mel') +
             (e.obs ? '. ' + e.obs : '') + '. Reserve sua travessia com antecedência — ' +
             'em dia de evento a lancha enche.' };
  }
  return { titulo: '', texto: '' };
};


/* ===================================================== A EMPRESA (quem somos)
   O texto que o cliente lê sobre a B12. Enquanto o Dhalsin não escrever o
   dele, o rascunho fica marcado — no painel, nunca na tela do cliente. */
function pSobre(raiz) {
  var A = B12.DB.ajustes, S = A.sobre || B12.SOBRE;
  var G = S.google || (S.google = JSON.parse(JSON.stringify(B12.SOBRE.google)));
  if (!Array.isArray(S.gastronomia)) S.gastronomia = [];
  function re() { B12.admDesenhar('sobre'); }

  raiz.appendChild(bloco(
    (S.rascunho
      ? '<div class="cx aviso entra"><h3>Isto ainda é rascunho</h3>' +
        '<p>O texto abaixo foi escrito por nós para a tela não nascer vazia. ' +
        '<b>O cliente já está lendo isso.</b> Troque pelas suas palavras e o aviso some.</p></div>'
      : '<div class="cx bom entra"><h3>Texto seu, no ar</h3>' +
        '<p>É isto que o cliente lê quando toca em “Quem somos nós”.</p></div>') +

    '<div class="cx entra entra-1"><h3>' + esc(S.titulo || 'Quem somos') + '</h3>' +
    '<p style="color:var(--gelo-2);line-height:1.6">' + esc(S.texto || '') + '</p>' +
    '<button type="button" class="btn pri" id="b-sobre-texto">Editar o texto</button></div>' +

    '<div class="faixa-sec"><div class="tit"><h2>Os três destaques</h2>' +
    '<button class="mini-btn" id="b-sobre-novo">+ Novo</button></div>' +
    '<p style="font-size:12.5px;color:var(--gelo-3);padding-bottom:8px">Aparecem numerados ' +
    'abaixo do texto. Três é o número que se lê; mais do que isso vira lista.</p></div>' +
    ((S.pontos || []).length
      ? '<div class="lista">' + S.pontos.map(function (x, i) {
          return '<div class="linha" data-ponto="' + i + '"><span class="tag">' + (i + 1) + '</span>' +
            '<div class="d"><b>' + esc(x.t) + '</b><small>' + esc(x.d) + '</small></div>' +
            '<button type="button" class="mini-btn" data-ponto-fora="' + i + '">Tirar</button></div>';
        }).join('') + '</div>'
      : '<div class="cx" style="margin-top:0"><p>Nenhum destaque. Toque em “+ Novo”.</p></div>') +

    listaFrases('missao', 'Nossa missão', 'O que a B12 faz todo dia', S.missao) +
    listaFrases('visao',  'Nossa visão',  'Onde a B12 quer chegar',   S.visao) +

    /* ---- onde comer ---- */
    '<div class="faixa-sec"><div class="tit"><h2>Onde comer</h2>' +
    '<button class="mini-btn" id="b-comer-novo">+ Novo</button></div>' +
    '<p style="font-size:12.5px;color:var(--gelo-3);padding-bottom:8px">Os restaurantes que ' +
    'você indica na Ilha. <b>Enquanto estiver vazio, a seção não aparece para o cliente</b> — ' +
    'nada de “em breve” na cara dele.</p></div>' +
    ((S.gastronomia || []).length
      ? '<div class="lista">' + S.gastronomia.map(function (c, i) {
          return '<div class="linha" data-comer="' + i + '">' +
            '<div class="d"><b>' + esc(c.nome) + '</b><small>' +
            esc([c.vila, c.insta ? '@' + c.insta : '', c.txt].filter(Boolean).join(' · ')) +
            '</small></div>' +
            '<button type="button" class="mini-btn" data-comer-fora="' + i + '">Tirar</button></div>';
        }).join('') + '</div>'
      : '<div class="cx" style="margin-top:0"><p>Nenhum restaurante cadastrado. ' +
        'A seção “Onde comer” está escondida do cliente.</p></div>') +

    /* ---- avaliações do Google ---- */
    '<div class="faixa-sec"><div class="tit"><h2>Avaliações</h2>' +
    '<button class="mini-btn" id="b-google-nota">Mudar a nota</button></div></div>' +
    '<div class="cx" style="margin-top:0"><div class="nota-google">' +
      '<div class="ng-num">' + String(G.nota || '—').replace('.', ',') + '</div>' +
      '<div class="ng-lado"><div class="ng-txt"><b>' + (G.total || 0) +
      '</b> avaliações no Google</div>' +
      '<div class="ajuda" style="margin-top:4px">conferido em ' +
      (G.verificadoEm ? B12.dataBR(G.verificadoEm) : 'nunca') + '</div></div></div>' +
      '<p class="ajuda" style="margin-top:10px">O app não lê o Google sozinho: para isso ' +
      'seria preciso a API paga do Google, que ainda devolve só cinco avaliações. ' +
      'Confira a nota no seu perfil de vez em quando e atualize aqui — número velho na ' +
      'vitrine é pior do que número nenhum.</p>' +
      '<a class="btn sec" href="' + B12.googleFicha() + '" target="_blank" rel="noopener">' +
      'Abrir meu perfil no Google</a></div>' +

    '<div class="faixa-sec"><div class="tit"><h2>Depoimentos em destaque</h2>' +
    '<button class="mini-btn" id="b-depo-novo">+ Novo</button></div>' +
    '<p style="font-size:12.5px;color:var(--gelo-3);padding-bottom:8px">Copie do seu perfil ' +
    'as avaliações que você quer mostrar primeiro. Sem nenhuma, a tela leva direto ao ' +
    'Google.</p></div>' +
    ((G.destaques || []).length
      ? '<div class="lista">' + G.destaques.map(function (d, i) {
          return '<div class="linha" data-depo="' + i + '">' +
            '<span class="tag">' + (d.nota || 5) + '★</span>' +
            '<div class="d"><b>' + esc(d.nome) + '</b><small>' + esc(d.texto) + '</small></div>' +
            '<button type="button" class="mini-btn" data-depo-fora="' + i + '">Tirar</button></div>';
        }).join('') + '</div>'
      : '<div class="cx" style="margin-top:0"><p>Nenhum depoimento em destaque.</p></div>')
  ));

  raiz.querySelector('#b-comer-novo').onclick = function () { editarComer(null); };
  raiz.querySelectorAll('[data-comer]').forEach(function (el) {
    el.onclick = function (ev) {
      if (ev.target.closest('[data-comer-fora]')) return;
      editarComer(+el.dataset.comer);
    };
  });
  raiz.querySelectorAll('[data-comer-fora]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();
      var i = +b.dataset.comerFora;
      if (!confirm('Tirar “' + S.gastronomia[i].nome + '” da lista?')) return;
      S.gastronomia.splice(i, 1); A.sobre = S; B12.salvar(); re();
    };
  });

  function editarComer(i) {
    var c = (i == null) ? { nome:'', vila:'', insta:'', txt:'' } : S.gastronomia[i];
    B12.folha({
      titulo: i == null ? 'Novo restaurante' : c.nome,
      sub: 'Aparece na tela Ilha do Mel, em “Onde comer”',
      corpo:
        B12.f_campo('Nome', 'nome', { valor: c.nome, max: 40, obrig: true,
          dica: 'Fim da Trilha' }) +
        B12.f_lista('Onde fica', 'vila', ['Encantadas', 'Brasília'], c.vila || 'Encantadas') +
        B12.f_campo('Instagram', 'insta', { valor: c.insta, max: 40, dica: 'sem o @' }) +
        B12.f_campo('O que é', 'txt', { valor: c.txt, max: 120,
          dica: 'Peixe do dia e mesa na areia, a dois minutos do trapiche' }),
      extra: i == null ? '' : '<button type="button" class="btn sec" id="b-comer-apagar">Apagar</button>',
      aoSalvar: function (d) {
        var nome = String(d.nome || '').trim();
        if (!nome) return { erro: 'Escreva o nome.', campo: 'nome' };
        var novo = { nome: nome, vila: String(d.vila || '').trim(),
                     insta: String(d.insta || '').trim().replace(/^@/, ''),
                     txt: String(d.txt || '').trim() };
        if (!Array.isArray(S.gastronomia)) S.gastronomia = [];
        if (i == null) S.gastronomia.push(novo); else S.gastronomia[i] = novo;
        A.sobre = S; B12.salvar(); re();
        return { ok: true };
      }
    });
    var ap = document.getElementById('b-comer-apagar');
    if (ap) ap.onclick = function () {
      S.gastronomia.splice(i, 1); A.sobre = S; B12.salvar(); B12.fecharFolha(); re();
    };
  }

  raiz.querySelector('#b-google-nota').onclick = function () {
    B12.folha({
      titulo: 'Avaliações no Google', sub: 'O que aparece na vitrine',
      corpo:
        B12.f_campo('Nota', 'nota', { tipo:'number', modo:'decimal', passo:'0.1',
          valor: G.nota, obrig: true, dica: '4.9' }) +
        B12.f_campo('Quantas avaliações', 'total', { tipo:'number', modo:'numeric',
          passo:'1', valor: G.total, obrig: true, dica: '242' }) +
        '<div class="ajuda">Abra o seu perfil no Google, olhe o número do lado das ' +
        'estrelas e copie para cá.</div>',
      aoSalvar: function (d) {
        var n = Number(String(d.nota).replace(',', '.'));
        if (!(n > 0 && n <= 5)) return { erro: 'A nota vai de 0 a 5.', campo: 'nota' };
        var t = Math.max(0, parseInt(d.total, 10) || 0);
        G.nota = Math.round(n * 10) / 10; G.total = t; G.verificadoEm = B12.hoje();
        S.google = G; A.sobre = S; B12.salvar(); re();
        return { ok: true };
      }
    });
  };
  raiz.querySelector('#b-depo-novo').onclick = function () { editarDepo(null); };
  raiz.querySelectorAll('[data-depo]').forEach(function (el) {
    el.onclick = function (ev) {
      if (ev.target.closest('[data-depo-fora]')) return;
      editarDepo(+el.dataset.depo);
    };
  });
  raiz.querySelectorAll('[data-depo-fora]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();
      var i = +b.dataset.depoFora;
      if (!confirm('Tirar o depoimento de “' + G.destaques[i].nome + '”?')) return;
      G.destaques.splice(i, 1); S.google = G; A.sobre = S; B12.salvar(); re();
    };
  });

  function editarDepo(i) {
    var d0 = (i == null) ? { nome:'', nota:5, texto:'', quando:'' } : G.destaques[i];
    B12.folha({
      titulo: i == null ? 'Novo depoimento' : d0.nome,
      sub: 'Copiado do seu perfil no Google',
      corpo:
        B12.f_campo('Quem escreveu', 'nome', { valor: d0.nome, max: 40, obrig: true,
          dica: 'Mariana Campos' }) +
        B12.f_campo('Nota', 'nota', { tipo:'number', modo:'numeric', passo:'1',
          valor: d0.nota || 5 }) +
        '<label for="c-texto">O que a pessoa escreveu</label>' +
        '<textarea' + B12.SEM_AUTO + ' id="c-texto" name="texto" rows="5" maxlength="400">' +
        esc(d0.texto || '') + '</textarea>' +
        B12.f_campo('Quando', 'quando', { valor: d0.quando, max: 24, dica: 'há 2 meses' }),
      extra: i == null ? '' : '<button type="button" class="btn sec" id="b-depo-apagar">Apagar</button>',
      aoSalvar: function (d) {
        var nome = String(d.nome || '').trim(), txt = String(d.texto || '').trim();
        if (!nome) return { erro: 'Escreva quem avaliou.', campo: 'nome' };
        if (!txt) return { erro: 'Cole o que a pessoa escreveu.', campo: 'texto' };
        var novo = { nome: nome, nota: Math.min(5, Math.max(1, parseInt(d.nota, 10) || 5)),
                     texto: txt, quando: String(d.quando || '').trim() };
        if (!Array.isArray(G.destaques)) G.destaques = [];
        if (i == null) G.destaques.push(novo); else G.destaques[i] = novo;
        S.google = G; A.sobre = S; B12.salvar(); re();
        return { ok: true };
      }
    });
    var ap = document.getElementById('b-depo-apagar');
    if (ap) ap.onclick = function () {
      G.destaques.splice(i, 1); S.google = G; A.sobre = S; B12.salvar();
      B12.fecharFolha(); re();
    };
  }

  /* Missao e visao sao duas listas iguais, entao um molde so para as duas:
     duplicar isto seria duplicar tambem o proximo conserto. */
  function listaFrases(campo, titulo, sub, arr) {
    return '<div class="faixa-sec"><div class="tit"><h2>' + titulo + '</h2>' +
      '<button class="mini-btn" data-frase-nova="' + campo + '">+ Nova</button></div>' +
      '<p style="font-size:12.5px;color:var(--gelo-3);padding-bottom:8px">' + sub +
      ' · o cliente lê em “Quem somos nós”.</p></div>' +
      ((arr || []).length
        ? '<div class="lista">' + arr.map(function (f, i) {
            return '<div class="linha" data-frase="' + campo + ':' + i + '">' +
              '<div class="d"><b style="font-weight:600">' + esc(f) + '</b></div>' +
              '<button type="button" class="mini-btn" data-frase-fora="' + campo + ':' + i + '">Tirar</button></div>';
          }).join('') + '</div>'
        : '<div class="cx" style="margin-top:0"><p>Nada escrito ainda. Toque em “+ Nova”.</p></div>');
  }

  raiz.querySelectorAll('[data-frase-nova]').forEach(function (b) {
    b.onclick = function () { editarFrase(b.dataset.fraseNova, null); };
  });
  raiz.querySelectorAll('[data-frase]').forEach(function (el) {
    el.onclick = function (ev) {
      if (ev.target.closest('[data-frase-fora]')) return;
      var q = el.dataset.frase.split(':');
      editarFrase(q[0], +q[1]);
    };
  });
  raiz.querySelectorAll('[data-frase-fora]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();
      var q = b.dataset.fraseFora.split(':'), campo = q[0], i = +q[1];
      if (!confirm('Tirar “' + S[campo][i] + '”?')) return;
      S[campo].splice(i, 1); A.sobre = S; B12.salvar(); re();
    };
  });

  function editarFrase(campo, i) {
    var atual = (i == null) ? '' : S[campo][i];
    B12.folha({
      titulo: i == null ? 'Nova frase' : 'Editar frase',
      sub: campo === 'missao' ? 'Nossa missão' : 'Nossa visão',
      corpo: B12.f_campo('Frase', 'f', { valor: atual, max: 120, obrig: true,
        dica: campo === 'missao' ? 'Transportar passageiros com segurança e responsabilidade.'
                                 : 'Ser uma referência em travessias para a Ilha do Mel.' }),
      extra: i == null ? '' : '<button type="button" class="btn sec" id="b-frase-apagar">Apagar</button>',
      aoSalvar: function (d) {
        var t = String(d.f || '').trim();
        if (!t) return { erro: 'Escreva a frase.', campo: 'f' };
        if (!Array.isArray(S[campo])) S[campo] = [];
        if (i == null) S[campo].push(t); else S[campo][i] = t;
        A.sobre = S; B12.salvar(); re();
        return { ok: true };
      }
    });
    var ap = document.getElementById('b-frase-apagar');
    if (ap) ap.onclick = function () {
      S[campo].splice(i, 1); A.sobre = S; B12.salvar(); B12.fecharFolha(); re();
    };
  }

  raiz.querySelector('#b-sobre-texto').onclick = function () {
    B12.folha({
      titulo: 'Quem somos',
      sub: 'É o que o cliente lê sobre a Estação B12',
      corpo:
        B12.f_campo('Título', 'titulo', { valor: S.titulo || 'Quem somos', max: 32, obrig: true }) +
        '<label for="c-texto">Texto</label>' +
        '<textarea' + B12.SEM_AUTO + ' id="c-texto" name="texto" rows="7" maxlength="900">' +
        esc(S.texto || '') + '</textarea>' +
        '<div class="ajuda">Escreva como você falaria com um cliente na frente. ' +
        'Quem é a B12, há quanto tempo, o que faz bem feito.</div>',
      aoSalvar: function (d) {
        var t = String(d.texto || '').trim();
        if (!t) return { erro: 'O texto não pode ficar vazio.', campo: 'texto' };
        S.titulo = String(d.titulo || '').trim() || 'Quem somos';
        S.texto = t;
        S.rascunho = false;            /* escreveu o dele: o aviso some */
        A.sobre = S; B12.salvar(); re();
        return { ok: true };
      }
    });
  };

  raiz.querySelector('#b-sobre-novo').onclick = function () { editarPonto(null); };
  raiz.querySelectorAll('[data-ponto]').forEach(function (el) {
    el.onclick = function (ev) {
      if (ev.target.closest('[data-ponto-fora]')) return;
      editarPonto(+el.dataset.ponto);
    };
  });
  raiz.querySelectorAll('[data-ponto-fora]').forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation();
      var i = +b.dataset.pontoFora;
      if (!confirm('Tirar “' + S.pontos[i].t + '”?')) return;
      S.pontos.splice(i, 1); A.sobre = S; B12.salvar(); re();
    };
  });

  function editarPonto(i) {
    var p = (i == null) ? { t: '', d: '' } : S.pontos[i];
    B12.folha({
      titulo: i == null ? 'Novo destaque' : p.t,
      sub: 'Uma coisa que a B12 faz bem',
      corpo:
        B12.f_campo('Destaque', 't', { valor: p.t, max: 34, obrig: true,
          dica: 'Embarcação própria' }) +
        B12.f_campo('Explicando', 'd', { valor: p.d, max: 110,
          dica: 'Lancha com 20 lugares, documentação em dia' }),
      extra: i == null ? '' : '<button type="button" class="btn sec" id="b-ponto-apagar">Apagar</button>',
      aoSalvar: function (d) {
        var t = String(d.t || '').trim();
        if (!t) return { erro: 'Escreva o destaque.', campo: 't' };
        p.t = t; p.d = String(d.d || '').trim();
        S.pontos = S.pontos || [];
        if (i == null) S.pontos.push(p);
        A.sobre = S; B12.salvar(); re();
        return { ok: true };
      }
    });
    var ap = document.getElementById('b-ponto-apagar');
    if (ap) ap.onclick = function () {
      S.pontos.splice(i, 1); A.sobre = S; B12.salvar(); B12.fecharFolha(); re();
    };
  }
}


/* ------------------------------------------------- quantos aparelhos têm o app
   PWA não passa por loja, então não existe "download". O que existe é isto, e
   a tela diz exatamente o que o número é — e o que ele não é. */
function blocoAparelhos(raiz) {
  var b = bloco(
    '<div class="faixa-sec"><div class="tit"><h2>O app no celular das pessoas</h2></div></div>' +
    '<div class="placar entra" id="rel-ap">' +
      tile(0, 'Com aviso ligado', 'n', 'destaque') +
      tile(0, 'Instalados', 'n') +
      tile(0, 'Ativos em 7 dias', 'n') +
    '</div>' +
    '<div class="cx entra entra-1" id="rel-ap-cx"><p class="ajuda" style="margin:0">conferindo na nuvem…</p></div>'
  );
  raiz.appendChild(b);

  B12.apContagem().then(function (res) {
    var cx = b.querySelector('#rel-ap-cx'), pl = b.querySelector('#rel-ap');
    if (res.erro) {
      cx.innerHTML = '<h3>Ainda não dá para contar</h3><p>' + (
        res.erro === 'semLogin' ? 'Entre na nuvem (Estação → Dados) para ver estes números: eles moram no banco, não neste aparelho.'
      : res.erro === 'semNuvem' ? 'A nuvem ainda não está ligada neste app.'
      : res.erro === 'recusado' ? 'O banco recusou a leitura. Falta rodar <b>nuvem/03-aparelhos.sql</b> no Supabase.'
      : 'Não consegui falar com a nuvem agora. Tente de novo com internet.') + '</p>';
      return;
    }
    var n = res.n;
    pl.innerHTML =
      tile(n.com_avisos || 0, 'Com aviso ligado', 'n', 'destaque') +
      tile(n.instalados || 0, 'Instalados', 'n') +
      tile(n.ativos_7 || 0, 'Ativos em 7 dias', 'n');
    B12.animarPlacar(pl);

    /* uma barra por grupo, para ver a proporção sem precisar fazer conta */
    var total = Math.max(1, n.total || 0);
    function barra(rot, v, cor) {
      var pc = Math.round((v || 0) / total * 100);
      return '<div style="margin-top:11px">' +
        '<div style="display:flex;justify-content:space-between;font-size:12.5px;' +
        'color:var(--gelo-2);margin-bottom:5px"><span>' + rot + '</span>' +
        '<b style="font-variant-numeric:tabular-nums">' + (v || 0) + ' · ' + pc + '%</b></div>' +
        '<div class="medidor"><i style="width:' + Math.max(2, pc) + '%;background:' + cor + '"></i></div></div>';
    }
    cx.innerHTML =
      '<h3>' + (n.total || 0) + ' aparelhos já abriram o app</h3>' +
      barra('Instalados na tela de início', n.instalados, 'var(--turq-500)') +
      barra('Aceitam receber aviso', n.com_avisos, 'var(--turq-600)') +
      barra('Ativos nos últimos 7 dias', n.ativos_7, '#F2B93B') +
      barra('Ativos nos últimos 30 dias', n.ativos_30, 'var(--gelo-3)') +
      '<p class="ajuda" style="margin-top:14px"><b>' + (n.novos_7 || 0) + ' novos</b> nos últimos 7 dias. ' +
      'É estimativa, não censo: quem limpa os dados do navegador conta de novo, e ' +
      'quem apaga o app não dá baixa. No iPhone, só recebe aviso quem instalou na tela de início — ' +
      'por isso os dois primeiros números costumam andar juntos.</p>';
  });
}

})();
