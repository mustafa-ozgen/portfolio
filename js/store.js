// JSON verisini bir kez yükler ve önbellekte tutar.
import { ROOT } from './dom.js';

const cache = new Map();

function load(path) {
  if (!cache.has(path)) {
    const request = fetch(ROOT + path, { cache: 'no-cache' }).then((response) => {
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      return response.json();
    });
    request.catch(() => cache.delete(path));
    cache.set(path, request);
  }
  return cache.get(path);
}

export const loadInfo = () => load('resources/info.json');
export const loadGroups = () => load('resources/categories.json').then((data) => data.groups);
export const loadTools = () => load('resources/tools.json');
export const loadProjects = () => load('resources/projects.json').then((data) => data.projects);
export const loadProject = (slug) => Promise.all([
  load(`projects/${slug}/project.json`),
  load(`projects/${slug}/media/index.json`),
]);
