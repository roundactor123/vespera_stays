const url = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1000&q=80`;
export const hero = url('1566073771259-6a8506099945');
const photos = [url('1520250497591-112f2f40a3f4'), url('1551882547-ff40c63fe5fa'), url('1542314831-068cd1dbfeeb')];
export const photoFor = (id: string) => photos[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % photos.length];
