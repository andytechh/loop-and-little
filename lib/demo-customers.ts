import {randomUUID} from 'node:crypto';
import {withLocalTestDb} from './test-orders';
import {InputError} from './request-body';

export type Customer={id:string;name:string;email:string;state:'active'|'suspended';created_at:number};
const seed=[
 ['00000000-0000-4000-8000-000000000001','Jamie Sample','jamie@example.test'],
 ['00000000-0000-4000-8000-000000000002','Alex Sample','alex@example.test'],
];
export function customers(){
 return withLocalTestDb(db=>{
  const put=db.prepare('INSERT OR IGNORE INTO test_customers(id,name,email,state,created_at) VALUES(?,?,?,?,?)');
  for(const row of seed)put.run(...row,'active',Date.now());
  return db.prepare('SELECT id,name,email,state,created_at FROM test_customers ORDER BY created_at DESC, email LIMIT 250').all() as unknown as Customer[];
 });
}
export function createCustomer(name:string,email:string){
 email=email.toLowerCase();
 withLocalTestDb(db=>{
  if(db.prepare('SELECT 1 FROM test_customers WHERE email=?').get(email))throw new InputError('A sample customer already uses that email.',409);
  if(Number(db.prepare('SELECT count(*) AS n FROM test_customers').get()?.n)>=250)throw new InputError('The sample customer directory is full.',409);
  const added=db.prepare("INSERT INTO test_customers(id,name,email,state,created_at) VALUES(?,?,?,'active',?) ON CONFLICT(email) DO NOTHING").run(randomUUID(),name,email,Date.now());
  if(!Number(added.changes))throw new InputError('A sample customer already uses that email.',409);
 });
}
export function customerState(id:string,state:Customer['state']){
 withLocalTestDb(db=>{if(!Number(db.prepare('UPDATE test_customers SET state=? WHERE id=?').run(state,id).changes))throw new InputError('Sample customer not found.',404);});
}
