CREATE TABLE payment_events(event TEXT PRIMARY KEY, kind TEXT NOT NULL, occurred TEXT NOT NULL, txn TEXT NOT NULL, effect TEXT NOT NULL, processed TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX events_by_txn ON payment_events(txn,effect,occurred);
CREATE TABLE licenses(id TEXT PRIMARY KEY, txn TEXT UNIQUE NOT NULL, customer TEXT NOT NULL, email_hash TEXT NOT NULL, claims TEXT NOT NULL, cap INTEGER NOT NULL, delivery TEXT DEFAULT 'pending', lease INTEGER DEFAULT 0);
CREATE INDEX email_lookup ON licenses(email_hash);
CREATE VIEW entitlements AS SELECT l.*, CASE
 WHEN EXISTS(SELECT 1 FROM payment_events WHERE txn=l.txn AND effect='refund') THEN 'revoked'
 WHEN (SELECT effect FROM payment_events WHERE txn=l.txn AND effect IN ('chargeback','chargeback_reverse') ORDER BY occurred DESC,event DESC LIMIT 1)='chargeback' THEN 'suspended'
 ELSE 'active' END AS state FROM licenses l;
CREATE TABLE activations(id TEXT PRIMARY KEY, license TEXT NOT NULL REFERENCES licenses(id), thumb TEXT NOT NULL, installation TEXT NOT NULL,label TEXT NOT NULL,status TEXT NOT NULL,created TEXT NOT NULL,checked TEXT NOT NULL, UNIQUE(license,thumb),UNIQUE(license,installation));
CREATE INDEX device_counts ON activations(license,status);
CREATE TABLE proofs(nonce TEXT PRIMARY KEY,expires INTEGER NOT NULL);
CREATE TABLE recovery_requests(id TEXT PRIMARY KEY, license TEXT REFERENCES licenses(id),digest TEXT NOT NULL,expires INTEGER NOT NULL,attempts INTEGER DEFAULT 0,used INTEGER DEFAULT 0,session TEXT);
CREATE INDEX sessions ON recovery_requests(session);
CREATE TABLE limits(bucket TEXT PRIMARY KEY,n INTEGER,expires INTEGER);
CREATE TABLE support(id TEXT PRIMARY KEY,license TEXT REFERENCES licenses(id),action TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
