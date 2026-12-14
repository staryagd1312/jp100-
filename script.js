'use strict';
const $=id=>document.getElementById(id), game=typeof Chess==='undefined'?null:new Chess();
const symbols={w:'♔♕♖♗♘♙',b:'♚♛♜♝♞♟'};let selected=null,possible=[],flipped=false,engine=null,ready=false,busy=false,queued=null,active=null;
function render(){if(!game)return;const order=flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7],state=game.board(),hist=game.history({verbose:true}),last=hist[hist.length-1];$('board').replaceChildren();$('ranks').replaceChildren();$('files').replaceChildren();for(const r of order){const rank=document.createElement('span');rank.textContent=8-r;$('ranks').append(rank);for(const c of order){const name='abcdefgh'[c]+(8-r),p=state[r][c],el=document.createElement('div');el.className='square '+((r+c)%2?'dark':'light');if(selected===name)el.classList.add('selected');if(possible.includes(name))el.classList.add('possible');if(last&&(last.from===name||last.to===name))el.classList.add('last');if(p){el.textContent=symbols[p.color]['kqrbnp'.indexOf(p.type)];el.classList.add(p.color==='w'?'white-piece':'black-piece')}el.onclick=()=>clickSquare(name);$('board').append(el)}}for(const c of order){const f=document.createElement('span');f.textContent='abcdefgh'[c];$('files').append(f)}$('turn').textContent=game.in_checkmate()?'MAT':game.in_draw()?'REMIS':(game.turn()==='w'?'Ruch białych':'Ruch czarnych')+(game.in_check()?' • SZACH':'');$('history').textContent=game.history().map((m,i)=>(i%2?'':(Math.floor(i/2)+1)+'. ')+m).join(' ')||'Brak ruchów'}
function invalidate(){queued=null;active=null;if(busy)engine.postMessage('stop');$('evaluation').textContent='—';$('bestMove').textContent='—';$('depth').textContent='GŁĘBOKOŚĆ: —'}
function changed(){selected=null;possible=[];invalidate();render()}
function clickSquare(name){if(selected&&possible.includes(name)){const moves=game.moves({square:selected,verbose:true});let promotion='q';if(moves.some(m=>m.to===name&&m.promotion)){promotion=(prompt('Promocja: q, r, b, n','q')||'q').toLowerCase();if(!['q','r','b','n'].includes(promotion))return}if(game.move({from:selected,to:name,promotion})){changed();return}}const p=game.get(name);selected=p&&p.color===game.turn()?name:null;possible=selected?game.moves({square:selected,verbose:true}).map(m=>m.to):[];render()}
function startSearch(){if(!ready||busy||!queued)return;active=queued;queued=null;busy=true;engine.postMessage('position fen '+active.fen);engine.postMessage('go depth 14')}
function analyze(){if(!ready){$('message').textContent='Silnik niedostępny lub jeszcze się ładuje.';return}if(game.game_over()){$('message').textContent='Partia zakończona. Cofnij ruch, aby analizować.';return}queued={fen:game.fen(),sign:game.turn()==='w'?1:-1};$('bestMove').textContent='Myślę…';$('message').textContent='Analiza pozycji…';if(busy){active=null;engine.postMessage('stop')}else startSearch()}
async function init(){try{const response=await fetch('https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js');if(!response.ok)throw Error('HTTP '+response.status);const url=URL.createObjectURL(new Blob([await response.text()],{type:'application/javascript'}));engine=new Worker(url);URL.revokeObjectURL(url);const timeout=setTimeout(()=>{if(!ready)$('status').textContent='AI NIE ODPOWIADA'},15000);engine.onerror=()=>{ready=false;busy=false;$('status').textContent='BŁĄD AI'};engine.onmessage=e=>{for(const line of String(e.data).split('\n')){if(line.trim()==='uciok'){clearTimeout(timeout);ready=true;$('status').textContent='AI GOTOWE'}if(active&&active.fen===game.fen()){const d=line.match(/depth (\d+)/),s=line.match(/score (cp|mate) (-?\d+)/);if(d&&s){$('depth').textContent='GŁĘBOKOŚĆ: '+d[1];const n=Number(s[2])*active.sign;$('evaluation').textContent=s[1]==='mate'?(n<0?'-':'')+'M'+Math.abs(n):(n>0?'+':'')+(n/100).toFixed(2)}if(line.startsWith('bestmove ')){const m=line.split(' ')[1];$('bestMove').textContent=/^[a-h][1-8][a-h][1-8]/.test(m)?m.slice(0,2)+' → '+m.slice(2):'—';$('message').textContent='Analiza zakończona.'}}if(line.startsWith('bestmove ')){busy=false;active=null;startSearch()}}};engine.postMessage('uci')}catch(e){$('status').textContent='BRAK AI';$('message').textContent='Silnik niedostępny: '+e.message}}
if(game){$('undo').onclick=()=>{game.undo();changed()};$('reset').onclick=()=>{game.reset();changed()};$('flip').onclick=()=>{flipped=!flipped;render()};$('analyze').onclick=analyze;$('import').onclick=()=>{const text=$('pgn').value.trim(),test=new Chess();if(!text||!test.load_pgn(text)){$('message').textContent='Nieprawidłowy PGN.';return}game.load_pgn(text);changed();$('message').textContent='Partia wczytana. Cofaj ruchy i analizuj.'};render();init()}else $('status').textContent='BRAK CHESS.JS';
// CWL CHESS - AUTOMATYCZNA ANALIZA

let lastAnalyzedFen = null;

setInterval(() => {
  if (!game || !isEngineReady || !stockfish) return;

  const currentFen = game.fen();

  if (currentFen === lastAnalyzedFen) return;

  lastAnalyzedFen = currentFen;

  if (game.game_over()) return;

  analyzePosition();
}, 300);
