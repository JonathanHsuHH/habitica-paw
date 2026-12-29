import axios from 'axios';

function syncGold (store, gp) {
  if (typeof gp === 'number' && store.state.user?.data?.stats) {
    store.state.user.data.stats.gp = gp;
  }
}

export async function fetch (store) {
  const response = await axios.get('/api/v4/wishlist');
  const payload = response.data?.data || {};
  store.state.wishlist.items = Array.isArray(payload.items) ? payload.items : [];
  store.state.wishlist.loaded = true;
  syncGold(store, payload.gp);
  return store.state.wishlist.items;
}

export async function create (store, { title, description, price }) {
  const response = await axios.post('/api/v4/wishlist', {
    title,
    description,
    price,
  });
  const payload = response.data?.data || {};
  if (Array.isArray(payload.items)) {
    store.state.wishlist.items = payload.items;
  }
  store.state.wishlist.loaded = true;
  syncGold(store, payload.gp);
  return payload.wish;
}

export async function update (store, { id, title, description, price }) {
  const response = await axios.put(`/api/v4/wishlist/${id}`, {
    title,
    description,
    price,
  });
  const payload = response.data?.data || {};
  if (Array.isArray(payload.items)) {
    store.state.wishlist.items = payload.items;
  }
  syncGold(store, payload.gp);
  return payload.wish;
}

export async function remove (store, id) {
  const response = await axios.delete(`/api/v4/wishlist/${id}`);
  const payload = response.data?.data || {};
  if (Array.isArray(payload.items)) {
    store.state.wishlist.items = payload.items;
  }
  syncGold(store, payload.gp);
  return store.state.wishlist.items;
}

export async function fulfill (store, id) {
  const response = await axios.post(`/api/v4/wishlist/${id}/fulfill`);
  const payload = response.data?.data || {};
  if (Array.isArray(payload.items)) {
    store.state.wishlist.items = payload.items;
  }
  syncGold(store, payload.gp);
  return payload.wish;
}

export async function reopen (store, { id, refund = true }) {
  const response = await axios.post(`/api/v4/wishlist/${id}/reopen`, { refund });
  const payload = response.data?.data || {};
  if (Array.isArray(payload.items)) {
    store.state.wishlist.items = payload.items;
  }
  syncGold(store, payload.gp);
  return payload.wish;
}
