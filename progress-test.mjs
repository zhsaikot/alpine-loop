import assert from 'node:assert/strict'
import {parseSave,defaults} from './progress.mjs'
const j={t:-.4,x:-38,yaw:2.1,meters:412,places:[0,1,4],mode:3,time:120}
const s=JSON.stringify({version:1,journey:j,options:{...defaults,quality:'High'}})
assert.deepEqual(parseSave(s).journey,j)
assert.equal(parseSave(s).options.quality,'High')
for(const value of ['broken','null','{}',s.replace('"version":1','"version":2'),s.replace('-38','-40'),s.replace('412','-12')]){
 assert.equal(parseSave(value).journey,null)
}
assert.deepEqual(parseSave(JSON.stringify({version:1,options:{sound:'yes',quality:'bad',sensitivity:0,nature:9,auto:1}})).options,defaults)
console.log('Progress validation and round-trip passed')
