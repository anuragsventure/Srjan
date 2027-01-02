/* Credit lines for pictures. Used by the gallery and by the Legal page, so both always say the same thing.
   The author field of an image record is copied from Wikimedia Commons. It is tidied here, and a few known problems are corrected by hand. */
(function () {
  var FIX = {
    'p:Meissen Porcelain': 'Sean Pathasema (photograph), Birmingham Museum of Art; Johann Joachim K\u00e4ndler (modeller)',
    'p:Mysore Painting': 'Durgada Krishnappa; source: National Gallery of Modern Art, New Delhi',
    'p:The Third of May 1808': 'Francisco de Goya (painting); image of the Prado painting from Wikimedia Commons',
    'p:Baburnama': 'Illustrated manuscript of the Baburnama; image from Wikimedia Commons',
    'p:Brihadisvara Temple': 'Rainer Halama, edited by UnpetitproleX',
    'p:Ajanta Caves': 'Soman (author assumed on Wikimedia Commons)',
    'a:Ajanta Masters': 'Soman (author assumed on Wikimedia Commons)',
    'p:Portland Vase': '\u00a9 Marie-Lan Nguyen / Wikimedia Commons',
    'a:Edvard Munch': 'National Library of Norway; photographer not named',
    'p:The Eiffel Tower': 'Benh Lieu Song',
    'p:The Last Supper': 'Uploaded by Binarystring, photographer not named; Leonardo da Vinci (painting)',
    'p:Strawberry Thief': 'Victoria and Albert Museum (picture), William Morris (design)',
    'p:Taj Mahal': '\u00a9 Yann Forget / Wikimedia Commons, edited by Jim Carter',
    'p:Hall of Mirrors': 'Myrabella / Wikimedia Commons',
    'p:Pashmina': 'Photograph of a Kashmir shawl, about 1840; author not named on Wikimedia Commons',
    'a:Katsushika Hokusai': 'Portrait of Katsushika Hokusai; author not named on Wikimedia Commons',
    'a:Wassily Kandinsky': 'Photograph of Wassily Kandinsky, Georges Meguerditchian, Centre Pompidou',
    'a:Pierre Auguste Renoir': 'Photograph of Pierre-Auguste Renoir; Mus\u00e9e d\u2019Orsay, Patrice Schmidt',
    'a:Jean Auguste Dominique Ingres': 'Pierre Petit (photographer)',
    'a:Paul C\u00e9zanne': 'Photograph of Paul C\u00e9zanne; author not named on Wikimedia Commons'
  };
  window.SrjanCredit = function (key, e, creator) {
    e = e || {};
    var by = FIX[key] || String(e.by || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    var unknown = !by || /^(unknown|missing name|anonymous|unbekannt)/i.test(by) || /\.(jpe?g|png)\b/i.test(by) || /derivative work/i.test(by);
    if (unknown) by = creator ? creator + ' (the work); photographer not named on Wikimedia Commons' : 'Author not named on Wikimedia Commons';
    by = by.replace(/\.+$/, '');
    var lic = e.lic || '';
    return { by: by, lic: lic, licUrl: e.licUrl || '', page: e.page || '', title: String(e.file || '').replace(/\.\w+$/, '') };
  };
})();
