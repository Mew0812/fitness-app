import {test,expect} from '@playwright/test'
import {seed,readRecords} from './helpers'

test('72時間ちょうどは赤、120時間ちょうどは黄色、有酸素は通常色。1ms後に切り替わる',async({page})=>{
  const now=Date.parse('2026-11-29T12:00:00Z')
  await page.clock.setFixedTime(now)
  await seed(page)
  await page.evaluate(async now=>{
    const request=indexedDB.open('myfitness',1)
    const db=await new Promise<IDBDatabase>(resolve=>{request.onsuccess=()=>resolve(request.result)})
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('data','readwrite'),store=tx.objectStore('data'),get=store.get('main')
      get.onsuccess=()=>{
        const data=get.result
        data.exercises=[{id:'a',name:'72時間',recordingMode:'strength'},{id:'b',name:'120時間',recordingMode:'reps',home:true},
          {id:'c',name:'未実施',recordingMode:'strength'},{id:'d',name:'有酸素',recordingMode:'cardio',cardioMode:'distance',cardioFields:['distance']}]
        data.storeExercises=data.exercises.map((e:{id:string})=>({storeId:'a',exerciseId:e.id}))
        data.workouts=[{id:'one',exerciseId:'a',date:'2026-11-26',trainedAt:now-72*3600000,weight:20,reps:10,sets:3},
          {id:'two',exerciseId:'b',date:'2026-11-24',trainedAt:now-120*3600000,weight:0,reps:10,sets:1},
          {id:'three',exerciseId:'d',date:'2026-11-29',trainedAt:now,kind:'cardio',metrics:{distance:3}}]
        store.put(data,'main')
      }
      tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)
    });db.close()
  },now)
  await page.reload()
  await page.getByRole('button',{name:'A店',exact:true}).tap()
  const before=await readRecords(page)
  const red=page.getByRole('button',{name:'72時間',exact:true})
  const yellow=page.getByRole('button',{name:'120時間',exact:true})
  await expect(red).toHaveClass('exercise-recent')
  await expect(yellow).toHaveClass('exercise-warm')
  await expect(page.getByRole('button',{name:'未実施',exact:true})).not.toHaveAttribute('class')
  await expect(page.getByRole('button',{name:'有酸素',exact:true})).not.toHaveAttribute('class')
  expect(await page.getByLabel('種目一覧').getByRole('button').evaluateAll(rows=>rows.map(row=>row.getAttribute('aria-label')))).toEqual(['未実施','120時間','72時間','有酸素'])
  await page.clock.setFixedTime(now+1)
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await expect(red).toHaveClass('exercise-warm')
  await expect(yellow).not.toHaveAttribute('class')
  expect(await readRecords(page)).toEqual(before)
})
