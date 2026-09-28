// Development/test adapter only. Never included by the Cloudflare Worker entrypoint.
import { createRequire } from "node:module";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
export function openLocalD1(filename=":memory:") {
  const sqlite=new DatabaseSync(filename);
  sqlite.exec("PRAGMA foreign_keys=ON");
  const execute=(sql,args)=>{
    const statement=sqlite.prepare(sql);
    if(statement.columns().length)return {results:statement.all(...args),meta:{changes:Number(sqlite.prepare("SELECT changes() n").get().n)}};
    const result=statement.run(...args);return {results:[],meta:{changes:Number(result.changes)}};
  };
  const db={sqlite,prepare(sql){
    let args=[];
    return {sql,get args(){return args;},bind(...values){args=values;return this;},async first(){return execute(sql,args).results[0]||null;},async all(){return execute(sql,args);},async run(){return execute(sql,args);}};
  },async batch(statements){
    sqlite.exec("BEGIN IMMEDIATE");
    try{const results=statements.map(s=>execute(s.sql,s.args));sqlite.exec("COMMIT");return results;}
    catch(error){sqlite.exec("ROLLBACK");throw error;}
  }};
  return db;
}
export function migrateLocal(db, directory){
  db.sqlite.exec("CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY)");
  for(const name of readdirSync(directory).filter(x=>x.endsWith(".sql")).sort()){
    if(db.sqlite.prepare("SELECT 1 FROM local_migrations WHERE name=?").get(name))continue;
    db.sqlite.exec("BEGIN");
    try{db.sqlite.exec(readFileSync(join(directory,name),"utf8"));db.sqlite.prepare("INSERT INTO local_migrations VALUES (?)").run(name);db.sqlite.exec("COMMIT");}
    catch(e){db.sqlite.exec("ROLLBACK");throw e;}
  }
}
