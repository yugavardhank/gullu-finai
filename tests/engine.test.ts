import { expect, test } from 'vitest'
import { quote, plan, paise, istDay, post, undo, forecast } from '../src/domain/engine'

const p = {today:'2026-12-25', until:'2027-01-04', cash:600000, bills:240000,
  minimum:15000, spent:0, essentials:0,
  goals:[{id:'phone',price:1200000,saved:0,date:'2027-07-13',priority:1}]}

test.each([[15000,'YES'],[15001,'YES_BUT'],[150000,'YES_BUT'],[150001,'STOP'],
  [200000,'STOP'],[220000,'STOP'],[360000,'STOP'],[360001,'NO']] as const)(
  '%i paise → %s',(a,v)=>expect(quote(p,a).verdict).toBe(v))
test('protect minimum before pacing',()=>{
  expect(plan(p)).toMatchObject({days:10,room:15000,capacity:150000,due:60000})
  expect(quote(p,60000).future).toBe(25000)
  expect(quote(p,200000).impacts).toEqual([{id:'phone',amount:50000,delay:9}])
  expect(quote(p,220000).impacts).toEqual([])
})
test('short plan without goals',()=>expect(quote({...p,cash:20000,bills:0,until:'2026-12-27',goals:[]},5000).verdict).toBe('STOP'))
test('one day and expired horizon',()=>{
  expect(quote({...p,until:'2026-12-26'},100).future).toBeNull()
  expect(()=>plan({...p,until:p.today})).toThrow()
})
test('IST and exact paise',()=>{
  expect(istDay(new Date('2026-12-24T18:30:00Z'))).toBe(p.today)
  expect(paise('0.29')).toBe(29)
})
test.each(['-1','1.123','1e4','9007199254740992',''])('reject %s',s=>expect(()=>paise(s)).toThrow())
test('invalid inputs',()=>{
  expect(()=>quote(p,0)).toThrow()
  expect(()=>plan({...p,cash:0.2})).toThrow()
  expect(()=>plan({...p,until:'2027-02-30'})).toThrow()
})
test('reserve fixed after earmark',()=>{
  const next=post(p,{id:'a',kind:'save',goal:'phone',amount:10000})
  expect(next.cash).toBe(p.cash)
  expect(plan(next)).toMatchObject({due:50000,capacity:150000})
})
test('idempotency and undo',()=>{
  const event={id:'x',kind:'spend',amount:60000} as const
  const next=post(post(p,event),event)
  expect(next.cash).toBe(540000)
  expect(undo(next)).toEqual(p)
})
test('bill, income and essentials',()=>{
  const paid=post(p,{id:'b',kind:'bill',amount:240000})
  expect(plan(paid).capacity).toBe(150000)
  expect(post(paid,{id:'i',kind:'income',amount:100}).cash).toBe(360100)
  expect(plan(post(p,{id:'e',kind:'essential',amount:10000})).capacity).toBe(150000)
})
test('fund high priority first, displace lowest first',()=>{
 const multi={...p,goals:[{...p.goals[0],id:'book',priority:2},...p.goals]}
 expect(quote(multi,100000).impacts[0].id).toBe('book')
 expect(plan({...multi,cash:450000}).goals.map(g=>g.funded)).toEqual([60000,0])
})
test('status by observed days',()=>{
 expect(forecast(100,10,6,0)).toBe('Too early')
 expect(forecast(100,10,7,0)).toBe('No progress yet')
 expect(forecast(100,10,7,70)).toBe('On track')
 expect(forecast(100,-1,7,70)).toBe('Overdue')
})
