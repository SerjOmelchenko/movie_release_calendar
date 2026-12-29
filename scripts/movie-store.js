'use strict';
// The full movie dataset, kept in data/movies/00.json … 15.json (movie ID
// modulo 16). It used to be one data/movies.json, which outgrew GitHub's
// 100 MB limit for a single file and blocked every push.
// Why 16: git stores a night's changes to 16 files in about 0.3 MB, but needs
// about 3 MB for 64 files, because it then fails to match old and new versions.
const fs = require('node:fs');
const path = require('node:path');

const SHARDS = 16;
const shardPath = (dataDir, n) => path.join(dataDir, 'movies', String(n).padStart(2, '0') + '.json');

// Returns every movie sorted by ID. A dataset that does not exist yet is
// empty; a missing or damaged part throws, because carrying on would save the
// catalog back without those movies.
function loadMovies(dataDir) {
  if (!fs.existsSync(path.join(dataDir, 'movies'))) return [];
  const movies = [];
  for (let n = 0; n < SHARDS; n++) {
    const file = shardPath(dataDir, n);
    try { for (const movie of JSON.parse(fs.readFileSync(file, 'utf8'))) movies.push(movie); }
    catch (error) { throw new Error(`Cannot read movie data ${file}: ${error.message}`); }
  }
  return movies.sort((a, b) => a.id - b.id);
}

function saveMovies(dataDir, movies) {
  const shards = Array.from({ length: SHARDS }, () => []);
  for (const movie of movies) {
    if (!Number.isSafeInteger(movie.id) || movie.id < 0) throw new Error(`Invalid movie ID: ${movie.id}`);
    shards[movie.id % SHARDS].push(movie);
  }
  fs.mkdirSync(path.join(dataDir, 'movies'), { recursive: true });
  shards.forEach((shard, n) => {
    shard.sort((a, b) => a.id - b.id);
    fs.writeFileSync(shardPath(dataDir, n), '[\n' + shard.map(movie => JSON.stringify(movie)).join(',\n') + '\n]\n');
  });
}

module.exports = { loadMovies, saveMovies };
