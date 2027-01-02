// The data layer (js/store.js). Applications by creators stay closed in demo mode unless the address has ?demo=1.

export const Store = window.SrjanStore;
export const applyClosed = () => Store.demo && !/[?&]demo=1/.test(location.search);
