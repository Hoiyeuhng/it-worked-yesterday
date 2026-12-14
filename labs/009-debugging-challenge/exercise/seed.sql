CREATE TABLE documents (
  id integer PRIMARY KEY,
  collection text NOT NULL,
  title text NOT NULL,
  published boolean NOT NULL
);
INSERT INTO documents VALUES
  (10, 'public', 'Canal Survey', true),
  (12, 'public', 'Evening Map', false),
  (17, 'public', 'CANAL Repairs', false),
  (20, 'preview', 'Layout Review', false);
