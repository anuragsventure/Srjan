// Works a visitor has saved on this device.
import { $, storage, toast } from './dom.js?v=e7f9bc4d16';
import { syncViewerFav } from './viewer.js?v=e7f9bc4d16';
import { refreshSavedRoom } from './room.js?v=e7f9bc4d16';

const favsIn = storage.get('srjan.favs', []);
export const favs = new Set(Array.isArray(favsIn) ? favsIn.filter(x => typeof x === 'string' && x.length < 200) : []);
let favsOk = true;
export const saveFavs = () => { favsOk = storage.set('srjan.favs', [...favs]); $('#favCount').textContent = favs.size; };

export function toggleFav(p) {
  const on = !favs.has(p.t); on ? favs.add(p.t) : favs.delete(p.t); saveFavs();
  syncViewerFav(); toast(!favsOk ? 'Your browser is blocking storage, so this is kept only until you close the page.' : on ? 'Saved to your collection' : 'Removed from your collection');
  refreshSavedRoom();
}
