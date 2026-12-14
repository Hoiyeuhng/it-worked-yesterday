CREATE TABLE seats (
  code text PRIMARY KEY,
  available boolean NOT NULL
);
INSERT INTO seats VALUES ('A1', true), ('A2', false), ('B1', true);
