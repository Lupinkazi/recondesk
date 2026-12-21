import test from 'node:test'
import assert from 'node:assert/strict'
import { histories, emptyFilters } from '../src/features/vault/history.ts'

test('history counts latest snapshots only and retains every revision in saved order', () => {
  const first = { id:'a', client:'north', name:'Close', saved:0, outstanding:2, status:'DRAFT' }
  const last = { ...first, saved:86400000, outstanding:0, status:'FINALIZED' }
  const other = { ...first, id:'b', client:'south', name:'May' }
  const list = [first,other,last]
  assert.deepEqual(histories(list), [[first,last],[other]])
  assert.deepEqual(histories(list,emptyFilters,true), [[other]])
  for (const filter of [{client:'north'},{status:'FINALIZED'},{query:' CLO '},{from:'1970-01-02'}])
    assert.deepEqual(histories(list,{...emptyFilters,...filter}), [[first,last]])
  assert.deepEqual(histories(list,{...emptyFilters,to:'1970-01-01'}), [[other]])
  assert.deepEqual(histories([]), [])
})
