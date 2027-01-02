// Work done only when something is about to be seen.

const lazyIOs = new Map();
const lazyIOFor = root => {
  let io = lazyIOs.get(root);
  if (!io) { io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); const f = en.target._lazy; if (f) f(); } }), { root, rootMargin: '1200px 0px' }); lazyIOs.set(root, io); }
  return io;
};
/* the node is usually added to the page a moment after this call, so the page it sits in is looked up just after */
export const lazy = (node, fn) => { node._lazy = fn; Promise.resolve().then(() => lazyIOFor(node.closest('.overlay') || null).observe(node)); };
const revealIO = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } }), { threshold: .08, rootMargin: '0px 0px -4% 0px' });
export const reveal = (node, delay) => { node.classList.add('reveal'); node.style.transitionDelay = (delay || 0) + 'ms'; revealIO.observe(node); };
