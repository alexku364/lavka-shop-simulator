export const PRODUCTS=[
 {id:'bread',name:'Хлеб',icon:'🍞',cost:25,price:50,category:'Еда'},
 {id:'milk',name:'Молоко',icon:'🥛',cost:40,price:80,category:'Еда'},
 {id:'apple',name:'Яблоки',icon:'🍎',cost:15,price:35,category:'Еда'},
 {id:'coffee',name:'Кофе',icon:'☕',cost:35,price:90,category:'Напитки'},
 {id:'water',name:'Вода',icon:'💧',cost:10,price:30,category:'Напитки'}
];
export const VERSION=1;
const integer=(n,min=1,max=10000)=>Number.isInteger(n)&&n>=min&&n<=max;
export function newStore(id,name){return {id,name,stage:0,cash:0,inventory:Object.fromEntries(PRODUCTS.map(p=>[p.id,0])),prices:Object.fromEntries(PRODUCTS.map(p=>[p.id,p.price])),rule:{enabled:false,threshold:3,target:15},forecast:Object.fromEntries(PRODUCTS.map(p=>[p.id,8])),lastDemand:Object.fromEntries(PRODUCTS.map(p=>[p.id,0])),observedDays:0};}
export function createGame(){const s={version:VERSION,day:1,stores:[newStore('s1','Лавка у дома')],operations:[],events:[],nextId:1,seed:20261208};record(s,s.stores[0],'capital',5000,null,0,'Стартовый капитал');return s;}
function storeBy(s,id){const st=s.stores.find(x=>x.id===id);if(!st)throw Error('Магазин не найден');return st;}
function productBy(id){const p=PRODUCTS.find(x=>x.id===id);if(!p)throw Error('Товар не найден');return p;}
function record(s,st,type,cashDelta,product,stockDelta,note,automatic=false){
 st.cash+=cashDelta;if(product)st.inventory[product]+=stockDelta;
 const op={id:s.nextId++,day:s.day,storeId:st.id,type,product,quantity:Math.abs(stockDelta),stockDelta,cashDelta,unitPrice:stockDelta?Math.abs(cashDelta/stockDelta):null,cashAfter:st.cash,stockAfter:product?st.inventory[product]:null,note,automatic};
 s.operations.push(op);return op;
}
function event(s,st,text){s.events.push({day:s.day,storeId:st.id,text});if(s.events.length>100)s.events.shift();}
export function supply(s,id,pid,qty,automatic=false){const st=storeBy(s,id),p=productBy(pid);if(!integer(qty))throw Error('Количество: целое число от 1 до 10 000');const total=p.cost*qty;if(total>st.cash)throw Error(`Для поставки нужно ${total} ₽, в кассе ${st.cash} ₽. Заказ не проведён.`);return record(s,st,'purchase',-total,pid,qty,automatic?'Автозаказ по правилу':'Ручная поставка',automatic);}
export function sell(s,id,pid,qty=1){const st=storeBy(s,id);productBy(pid);if(!integer(qty))throw Error('Количество: целое число от 1 до 10 000');if(st.inventory[pid]<qty)throw Error(`Недостаточно товара: доступно ${st.inventory[pid]} шт. Продажа не проведена.`);return record(s,st,'sale',st.prices[pid]*qty,pid,-qty,'Покупка клиента');}
export function setPrice(s,id,pid,price){const st=storeBy(s,id),p=productBy(pid);if(!integer(price,p.cost,1000))throw Error(`Цена: целое число от ${p.cost} до 1000 ₽`);st.prices[pid]=price;}
export function setRule(s,id,enabled,threshold,target){const st=storeBy(s,id);if(!integer(threshold,0,500)||!integer(target,1,1000)||target<=threshold)throw Error('Порог: 0–500, цель: 1–1000 и больше порога');st.rule={enabled:Boolean(enabled),threshold,target};}
export function totals(s,id,from=1,to=s.day){const ops=s.operations.filter(o=>(!id||o.storeId===id)&&o.day>=from&&o.day<=to);const sum=t=>ops.filter(o=>o.type===t).reduce((a,o)=>a+Math.abs(o.cashDelta),0);const revenue=sum('sale'),purchases=sum('purchase'),expansion=sum('expansion');return {revenue,purchases,expansion,expenses:purchases+expansion,result:revenue-purchases-expansion,withdrawn:sum('withdraw'),cashDelta:ops.reduce((a,o)=>a+o.cashDelta,0),operations:ops.length};}
export function withdraw(s,id,amount){const st=storeBy(s,id),t=totals(s,id);const limit=Math.max(0,Math.min(st.cash,t.result-t.withdrawn));if(!integer(amount)||amount>limit)throw Error(`Можно забрать до ${limit} ₽: только положительный накопленный денежный результат, в пределах кассы.`);record(s,st,'withdraw',-amount,null,0,'В личный кошелёк игрока');}
export function expand(s,id){const st=storeBy(s,id),t=totals(s,id);if(st.stage===0){if(t.revenue<2000||st.cash<1500)throw Error('Для магазина: выручка от 2 000 ₽ и 1 500 ₽ в кассе');record(s,st,'expansion',-1500,null,0,'Расширение ларька до магазина');st.stage=1;return;}
 if(st.stage!==1||s.stores.length>1)throw Error('Сеть уже открыта');if(t.revenue<6000||st.cash<4200)throw Error('Для сети: выручка от 6 000 ₽ и 4 200 ₽ в кассе (3 000 ₽ открытие + 1 200 ₽ перевод)');record(s,st,'expansion',-3000,null,0,'Открытие второй точки');const next=newStore('s2','Лавка на площади');next.rule={...st.rule};s.stores.push(next);record(s,st,'transfer',-1200,null,0,'Перевод во вторую точку');record(s,next,'transfer',1200,null,0,'Получено от первой точки');st.stage=2;}
function rng(s){s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;return s.seed/4294967296;}
function autoOrder(s,st,failures){if(!st.rule.enabled)return;for(const p of PRODUCTS){if(st.inventory[p.id]>st.rule.threshold)continue;const target=Math.max(st.rule.target,Math.ceil(st.forecast[p.id]*2));const qty=target-st.inventory[p.id];try{supply(s,st.id,p.id,qty,true);}catch(e){if(!failures.has(p.id)){event(s,st,`${p.name}: ${e.message}`);failures.add(p.id);}}}}
export function simulate(s,days=1){if(!integer(days,1,100))throw Error('Выберите от 1 до 100 дней');for(let d=0;d<days;d++){
 for(const st of s.stores){const failures=new Set();const demand=Object.fromEntries(PRODUCTS.map(p=>[p.id,0]));autoOrder(s,st,failures);const customers=st.stage===0?36:60;let served=0,lost=0;
 for(let c=0;c<customers;c++){const p=PRODUCTS[Math.floor(rng(s)*PRODUCTS.length)];const priceFactor=Math.min(1,p.price/st.prices[p.id]);if(rng(s)>priceFactor)continue;const qty=1+Math.floor(rng(s)*2);demand[p.id]+=qty;if(st.inventory[p.id]>=qty){sell(s,st.id,p.id,qty);served++;}else lost++;autoOrder(s,st,failures);}
 for(const p of PRODUCTS)st.forecast[p.id]=Math.round((.7*st.forecast[p.id]+.3*demand[p.id])*100)/100;
 st.lastDemand=demand;st.observedDays++;event(s,st,`День ${s.day}: ${customers} покупателей, ${served} покупок, ${lost} ушли из-за отсутствия товара. Прогноз обновлён.`);
 }s.day++;}return s;}
export function resetAdaptation(s,id){const st=storeBy(s,id);st.forecast=Object.fromEntries(PRODUCTS.map(p=>[p.id,8]));st.lastDemand=Object.fromEntries(PRODUCTS.map(p=>[p.id,0]));st.observedDays=0;event(s,st,'Адаптация сброшена. История операций сохранена.');}
export function reconcile(s,id){const st=storeBy(s,id),ops=s.operations.filter(o=>o.storeId===id);const cash=ops.reduce((a,o)=>a+o.cashDelta,0);const inventory=Object.fromEntries(PRODUCTS.map(p=>[p.id,ops.filter(o=>o.product===p.id).reduce((a,o)=>a+o.stockDelta,0)]));return {ok:cash===st.cash&&PRODUCTS.every(p=>inventory[p.id]===st.inventory[p.id]),cash,inventory};}
export function restore(raw){const s=JSON.parse(raw);if(s?.version!==VERSION||!integer(s.day)||!Array.isArray(s.stores)||!s.stores.length||!Array.isArray(s.operations)||!Array.isArray(s.events))throw Error('Неверный формат сохранения');for(const st of s.stores){if(!Number.isInteger(st.cash)||st.cash<0||!PRODUCTS.every(p=>Number.isInteger(st.inventory?.[p.id])&&st.inventory[p.id]>=0&&Number.isFinite(st.forecast?.[p.id])&&st.forecast[p.id]>0))throw Error('Повреждены данные магазина');if(!reconcile(s,st.id).ok)throw Error('Сохранение не прошло сверку');}return s;}
