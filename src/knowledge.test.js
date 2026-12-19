import test from 'node:test'
import assert from 'node:assert/strict'
import { graph, practices, examples, select, matchCase } from './knowledge.js'
import { turn } from './guide.js'

const context={values:[[40,320],[40,10],[100,25]],known:[[false,false],[false,false],[false,false]]}
test('All references resolve and every practice has multiple examples',()=>{
  const ids=new Set(graph.nodes.map(n=>n.id))
  assert.equal(ids.size,graph.nodes.length)
  for(const edge of graph.edges){
    assert.ok(ids.has(edge.from)&&ids.has(edge.to))
    if(edge.method) assert.ok(ids.has(edge.method))
  }
  for(const p of practices) {
    assert.ok(examples(p.id).length>=2)
    assert.equal(turn(p.label,context,[]).proof.method.id,p.id)
  }
})
test('Every case link opens its own evidence with a scope limitation',()=>{
  for(const n of graph.nodes.filter(x=>x.type==='experience')){
    assert.equal(matchCase(n.label).id,n.id)
    assert.equal(turn(n.label,context,[]).proof.item.id,n.id)
    assert.ok(n.limit)
  }
})
test('All design, verification and scale routes cite a linked case',()=>{
  for(const n of graph.nodes.filter(x=>x.index!=null)){
    for(const stage of [0,1,2]){
      const {item,method}=select(n.index,stage)
      assert.ok(examples(method.id).some(x=>x.id===item.id))
      assert.equal(graph.edges.find(e=>e.from===n.id && e.rel===['design','verify','scale'][stage]).method,method.id)
    }
  }
})
test('Concept, simulation, production and handoff stay distinct',()=>{
  const first=turn('When did you change your mind?',context,[])
  assert.equal(first.proof.item.id,'ocs2')
  assert.equal(first.proof.demo.id,'orbit')
  assert.equal(turn('How would you verify this?',first,[]).focus,'ocs2')
  assert.equal(turn('AIDA',context,[]).proof.demo.id,'flight')
  assert.equal(turn('Boeing',context,[]).proof.item.id,'boeing')
  assert.equal(turn('What is your experience with CNC?',context,[]).proof.item.id,'shop')
  assert.equal(turn('unknown',context,[]).proof,undefined)
})
