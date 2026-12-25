import { z } from 'zod'

const money = z.int().nonnegative()
const positive = z.int().positive()
const key = z.string().trim().min(1)
const date = z.iso.date()
const goal = z.object({
  id:key, price:positive, saved:money, date, priority:positive,
  baseline:z.object({day:date, saved:money}).optional()
})
const schema = z.object({
  today:date, until:date, cash:money, bills:money, minimum:money,
  spent:money, essentials:money, goals:z.array(goal).max(3)
})
export type Budget = z.infer<typeof schema>
export type State = Budget & {last?: {id:string, before:State}}

export function paise(text:string) {
  const [whole, fraction=''] = z.string().trim().regex(/^\d{1,16}(?:\.\d{1,2})?$/).parse(text).split('.')
  return money.parse(Number(whole + fraction.padEnd(2,'0')))
}

export function istDay(now:Date) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(now)
}
const daysBetween = (start:string,end:string)=>(Date.parse(end)-Date.parse(start))/86400000
function ceilRatio(a:number,b:number,c:number) {
  return money.parse(Number((BigInt(a)*BigInt(b)+BigInt(c)-1n)/BigInt(c)))
}

export function plan(input:Budget) {
  const b=schema.parse(input)
  const days=positive.parse(daysBetween(b.today,b.until))
  if (b.essentials>b.spent) throw Error('Essentials exceed recorded spending')
  for(const field of ['id','priority'] as const){
    if(new Set(b.goals.map(g=>g[field])).size!==b.goals.length) throw Error('Duplicate goal '+field)
  }
  const remainingToday=Math.max(0,b.minimum-b.essentials)
  const protectedCost=money.parse(remainingToday+b.minimum*(days-1))
  const saved=money.parse(b.goals.reduce((sum,g)=>sum+g.saved,0))
  const afterBills=b.cash-b.bills
  const available=z.int().parse(afterBills-saved-protectedCost)
  let pool=Math.max(0,available)
  const goals=b.goals.sort((a,b)=>a.priority-b.priority).map(g=>{
    const horizon=daysBetween(b.today,g.date)
    const remaining=Math.max(0,g.price-g.saved)
    // Preserve the morning request until the next IST day.
    const opening=g.baseline?.day===b.today?g.baseline.saved:g.saved
    const base=Math.max(0,g.price-opening)
    const requested=horizon<=days?base:ceilRatio(base,days,horizon)
    const due=Math.min(remaining,Math.max(0,z.int().parse(requested+(opening-g.saved))))
    const funded=Math.min(pool,due)
    pool-=funded
    const status=!remaining?'Complete':horizon<0?'Overdue':!horizon?'Due':
      funded===due?'Funded':funded?'Partial':'Unfunded'
    return {id:g.id,remaining,horizon,due,funded,status}
  })
  const due=money.parse(goals.reduce((sum,g)=>sum+g.due,0))
  const capacity=z.int().parse(available-due)
  const free=capacity+protectedCost
  const cap=Math.floor(z.int().parse(free+b.spent)/days)
  const room=Math.max(0,cap-b.spent-remainingToday)
  return {days,due,goals,capacity,available,afterBills,free,room,cap,remainingToday,protectedCost,
    weekly:Number(BigInt(Math.max(0,capacity))*BigInt(Math.min(7,days))/BigInt(days))}
}

export function quote(b:Budget,amount:number) {
  positive.parse(amount)
  const p=plan(b)
  const impacts:{id:string,amount:number,delay:number}[]=[]
  function result(verdict:'YES'|'YES_BUT'|'STOP'|'NO',reason:string) {
    const future=verdict==='YES_BUT' && p.days>1?
      Math.floor((p.free-amount-p.remainingToday)/(p.days-1)):null
    return {verdict,reason,impacts,future,left:Math.max(0,p.room-amount)}
  }
  if(amount>p.afterBills) return result('NO','Cash or bills would come up short.')
  if(amount>p.available) return result('STOP','Essentials or existing savings would be at risk.')
  if(p.capacity<0) return result('STOP','Your goal plan already has a shortfall.')
  if(amount>p.capacity) {
    let gap=amount-p.capacity
    for(const g of [...p.goals].reverse()){
      const displaced=Math.min(gap,g.due)
      if(displaced && g.horizon>0)
        impacts.push({id:g.id,amount:displaced,delay:ceilRatio(displaced,g.horizon,g.remaining)})
      gap-=displaced
    }
    return result('STOP','This would use planned goal savings.')
  }
  return amount<=p.room?result('YES','Within today’s allowance.'):result('YES_BUT','This uses some of your remaining flexibility.')
}

type Entry={id:string,amount:number,kind:'income'|'bill'|'spend'|'essential'|'save'|'release',goal?:string}
export function post(b:State,event:Entry):State {
  const id=key.parse(event.id)
  for(let cursor=b;cursor.last;cursor=cursor.last.before) if(cursor.last.id===id) return b
  const a=positive.parse(event.amount)
  const snapshot=plan(b)
  const next:State={...b,last:{id,before:b}}
  switch(event.kind){
    case 'income': next.cash+=a; break
    case 'bill': next.cash-=a; next.bills-=a; break
    case 'essential':
    case 'spend':
      next.cash-=a
      next.spent+=a
      if(event.kind==='essential') next.essentials+=a
      break
    case 'save':
    case 'release': {
      const g=b.goals.find(g=>g.id===event.goal)
      if(!g) throw Error('Unknown goal')
      const saved=g.saved+(event.kind==='save'?a:-a)
      if(event.kind==='save' && (a>snapshot.available || saved>g.price)) throw Error('Contribution exceeds available funds or goal')
      const baseline=g.baseline?.day===b.today?g.baseline:{day:b.today,saved:g.saved}
      next.goals=b.goals.map(item=>item===g?{...g,baseline,saved}:item)
      break
    }
    default: throw Error('Unknown entry')
  }
  plan(next)
  return next
}
export function undo(b:State){return b.last?.before??b}

export function forecast(remaining:number,days:number,observed:number,net:number){
  money.parse(remaining)
  z.int().parse(days)
  money.max(28).parse(observed)
  z.int().parse(net)
  if(!remaining) return 'Complete'
  if(days<=0) return days?'Overdue':'Due'
  if(observed<7) return 'Too early'
  if(net<=0) return 'No progress yet'
  const late=ceilRatio(remaining,observed,net)-days
  return late<=0?'On track':late<=14?'At risk':'Behind'
}
