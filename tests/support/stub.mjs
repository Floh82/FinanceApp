// Minimal-Attrappe für native Module in Node-Tests
const noop = async () => null;
export const isAvailableAsync = async () => false;
export const getItemAsync = noop;
export const setItemAsync = noop;
export const deleteItemAsync = noop;
export const Platform = { OS: 'node', select: (o) => o.default };
export default { getItem: noop, setItem: noop, removeItem: noop };
