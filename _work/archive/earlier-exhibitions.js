/* Earlier curated exhibitions, replaced by the ten in js/data-exhibitions.js. Kept for reference. Not loaded by the site. */
window.EXHIBITIONS = [];
window.EXHIBITIONS.push(
  { id: "painted-epics", title: "The Painted Epics", by: "Srjan Curators", tagline: "Raja Ravi Varma and the gods, kings and heroines of Indian literature.",
    text: "Before Ravi Varma, few Indians had seen a face for Shakuntala or Damayanti. He gave them one. These works show how a painter from the royal family of Kerala used European oil painting to retell the Mahabharata, the Ramayana and the plays of Kalidasa, and how his printed pictures carried those stories into millions of homes.",
    works: ["Shakuntala Looking Back to Look at Dushyanta", "Hamsa Damayanti", "Vishwamitra and Menaka", "Jatayu Vadham"] },
  { id: "faces-that-look-back", title: "Faces That Look Back", by: "Srjan Curators", tagline: "Portraits from many places and many centuries.",
    text: "A good portrait is a conversation. From a Florentine merchant's wife to a Rajput court beauty, these sitters hold our attention across the centuries, and each painter found a different way to bring a face to life.",
    works: ["Mona Lisa", "Self Portrait as a Tahitian", "Lady with an Ermine", "Bani Thani", "Olympia", "Three Girls", "The Laughing Cavalier", "Arrangement in Grey and Black No. 1 ('Whistler's Mother')"] },
  { id: "water-mist-sky", title: "Water, Mist and Sky", by: "Srjan Curators", tagline: "Landscapes where weather is the subject.",
    text: "Waves, fog, harbour smoke and still ponds. Painters from Song China to Victorian England and Edo Japan treated the atmosphere as seriously as any figure, and the results look strikingly modern.",
    works: ["Water Lilies", "Impression, Sunrise", "Wanderer above the Sea of Fog", "The Fighting Temeraire", "The Hay Wain", "Dwelling in the Fuchun Mountains", "A Thousand Li of Rivers and Mountains"] },
  { id: "everyday-life", title: "Everyday Life", by: "Srjan Curators", tagline: "Ordinary days, painted with great care.",
    text: "Great art is not only about gods and kings. A kitchen maid, hunters on their way home, a festival crowd, a lunch by the river and an umbrella on a wet street: these painters looked at ordinary life and found it worth a masterpiece.",
    works: ["The Milkmaid", "Hunters in the Snow", "Along the River During the Qingming Festival", "Luncheon of the Boating Party", "Paris Street; Rainy Day", "The Dance Class"] }
);
window.EXHIBITIONS.unshift({
  id: "the-mughal-eye", title: "The Mughal Eye", thread: true, by: "Srjan Curators", tagline: "One court, seen as a painting, a city, a fort and a shawl.",
  text: "Mughal taste ran through everything. The allegory in a court painting, the red sandstone of a royal city, the walls of a palace fort and the pattern of a Kashmir shawl all come from the same eye for symmetry, order and fine detail. Walk through them side by side to see how art, spaces and design shared one language.",
  works: ["Jahangir Preferring a Sufi Shaikh to Kings", "Fatehpur Sikri", "Red Fort, Delhi", "Pashmina"]
});
window.EXHIBITIONS.splice(1, 0,
  { id: "thread-blue", title: "Blue", thread: true, by: "Srjan Curators", tagline: "One colour across art and design.",
    text: "Prussian blue in a Japanese print, lapis ultramarine in a Dutch turban, a midnight sky in France and indigo on an English wallpaper. Blue was hard to make and costly, and each of these makers solved it in a different way.",
    works: ["The Great Wave off Kanagawa", "Girl with a Pearl Earring", "The Starry Night", "Strawberry Thief"] },
  { id: "thread-lamplight", title: "Working with Light", thread: true, by: "Srjan Curators", tagline: "Four makers who treated light as their main material.",
    text: "A gaslit café, a beam through a tavern window, a glass lamp and a hall of mirrors lit by a few candles. Each uses a small light to build a whole room.",
    works: ["Café Terrace at Night", "The Calling of Saint Matthew", "Tiffany Wisteria Lamp", "Sheesh Mahal, Amer Fort"] },
  { id: "thread-pattern", title: "Pattern Everywhere", thread: true, by: "Srjan Curators", tagline: "Carved plaster, printed cotton, a woven carpet and tied and dyed silk.",
    text: "Repeating pattern is how people have decorated nearly everything they touch. These four show four ways of doing it: carved plaster in a palace, a printed cotton, a woven carpet and a silk cloth dyed thread by thread.",
    works: ["The Alhambra", "Strawberry Thief", "Ardabil Carpet", "Patola"] }
);
window.EXHIBITIONS.splice(4, 0,
  { id: "thread-womens-hands", title: "Women's Hands", thread: true, by: "Srjan Curators", tagline: "Four traditions carried largely by women.",
    text: "Painting a mud wall, stitching old cloth, embroidering a wedding wrap. These traditions have been kept alive and handed down mostly by women, often with no signature on the work and no fee for the skill.",
    works: ["Madhubani Painting", "Warli Painting", "Kantha", "Phulkari"] },
  { id: "thread-courtyards", title: "Courtyards", thread: true, by: "Srjan Curators", tagline: "The room with no roof, from Granada to Kerala.",
    text: "A courtyard brings in light, air and rain, and makes one family's house feel like a small world. Here are four ways of building around one, from a Moorish palace to a Kerala home, a merchant's mansion in Tamil Nadu and a desert haveli in Rajasthan.",
    works: ["Court of the Lions", "Nalukettu", "Chettinad Mansions", "Patwon Ki Haveli"] }
);
window.EXHIBITIONS.push(
  { id: "van-gogh-south", title: "Van Gogh in the South", by: "Srjan Curators", tagline: "Two years in Arles and Saint Rémy.",
    text: "In 1888 Van Gogh left Paris for Arles, in the south of France, looking for light and colour. Over the next two years, in Arles and at the asylum in Saint Rémy, he painted a house, a bedroom, a night sky, a field of flowers and himself. Many of the paintings he is best loved for come from this short time.",
    works: ["Sunflowers", "Bedroom in Arles", "The Yellow House", "Starry Night Over the Rhône", "Irises", "Almond Blossoms", "Self Portrait with Bandaged Ear"] },
  { id: "books-of-emperors", title: "Books of the Emperors", by: "Srjan Curators", tagline: "How the Mughals told their own story.",
    text: "The Mughal emperors had their lives and their dynasties written down and painted by some of the finest artists of their age. The Hamzanama, the Baburnama, the Akbarnama and the Padshahnama show how a workshop of Persian and Indian painters turned books into the grandest art of the court.",
    works: ["Hamzanama", "Baburnama", "Akbarnama", "Padshahnama"] },
  { id: "hills-and-courts", title: "Painting in the Hills and Courts", by: "Srjan Curators", tagline: "Five schools of Indian miniature painting.",
    text: "While the Mughal court painted history, the smaller courts of India painted love, music and devotion. The hill states of the Himalaya, the kings of Rajasthan and the sultans of the Deccan each made a school of their own, with their own colours, faces and landscapes.",
    works: ["Pahari Painting", "Basohli Painting", "Kangra Painting", "Rajput Painting", "Deccan Painting", "Ragamala Paintings"] },
  { id: "walls-that-remember", title: "Walls That Remember", by: "Srjan Curators", tagline: "Painting on rock and plaster, from the Stone Age to the 1700s.",
    text: "Before paper there were walls. From the hunters of Bhimbetka to the Buddhist painters of Ajanta, from a Jain lotus pond at Sittanavasal to the temples of Lepakshi and Kerala, India has painted on rock and plaster for ten thousand years, and much of it can still be seen.",
    works: ["Bhimbetka Rock Shelters", "Ajanta Caves", "Sittanavasal Cave", "Veerabhadra Temple, Lepakshi", "Kerala Murals"] },
  { id: "bengal-school", title: "The Bengal School", by: "Srjan Curators", tagline: "Indian painting finds its modern voice.",
    text: "At the start of the 1900s, Abanindranath Tagore and a circle of artists in Bengal turned away from European academic style to look again at Mughal, Rajput and Asian painting. Their soft washes and themes from Indian history and poetry gave India a modern art of its own, and his brother Gaganendranath Tagore took it toward Cubism.",
    works: ["Bharat Mata", "The Passing of Shah Jahan", "The Banished Yaksha", "City in the Night"] },
  { id: "temples-in-stone", title: "Temples in Stone", by: "Srjan Curators", tagline: "Six sacred places of India and what their builders achieved.",
    text: "A temple is built to bring people close to the divine, and the builders of India have used rock, granite, sandstone and marble to do it. These six places range from the caves of Ellora, carved from a cliff, to the golden pavilion in the pool at Amritsar.",
    works: ["Ellora Caves", "Khajuraho Temples", "Virupaksha Temple, Hampi", "Shore Temple, Mahabalipuram", "Modhera Sun Temple", "Golden Temple, Amritsar"] },
  { id: "forts-of-rajasthan", title: "Fortresses of Rajasthan", by: "Srjan Curators", tagline: "Palaces built on hills and in the desert.",
    text: "The Rajput kings of Rajasthan built their forts on hilltops and in the desert, and made them palaces as well as defences. Their walls hold courts, mirrored halls and carved windows, and these four are among the grandest.",
    works: ["Amer Fort", "Mehrangarh Fort", "Jaisalmer Fort", "City Palace, Udaipur"] },
  { id: "tombs-of-empires", title: "Tombs of Empires", by: "Srjan Curators", tagline: "Three memorials of love and power.",
    text: "Mughal and Deccan rulers built tombs for the people they loved or served. One is a husband's memorial to his wife in white marble, one is a son's tomb for his mother that echoes it, and one holds one of the largest domes in the world.",
    works: ["Taj Mahal", "Bibi Ka Maqbara", "Gol Gumbaz"] },
  { id: "cloth-of-india", title: "Cloth of India", by: "Srjan Curators", tagline: "Gold thread, fine wool and woven pattern.",
    text: "India has made some of the finest cloth in the world for thousands of years. A silk sari from Varanasi, a double ikat patola from Gujarat, a Paithani from Maharashtra and a pashmina from the Himalaya show the skill that goes into each.",
    works: ["Banarasi Sari", "Paithani Sari", "Patola", "Pashmina"] },
  { id: "made-by-hand", title: "Made by Hand Across the World", by: "Srjan Curators", tagline: "Five treasures of craft from Asia and Europe.",
    text: "A carpet from Persia, a vase from Rome, an embroidery from England, porcelain from Saxony and a tiny toggle for a kimono: each of these objects is the work of hands, and each has outlived the people who made it.",
    works: ["Ardabil Carpet", "Portland Vase", "Bayeux Tapestry", "Meissen Porcelain", "Kimono", "Netsuke"] },
  { id: "dutch-and-spanish", title: "Dutch and Spanish Masters", by: "Srjan Curators", tagline: "Seventeenth century painting at its height.",
    text: "In the 1600s, the Dutch painters looked at the world around them, and the Spanish court painted history and power. Vermeer's town and his studio, Rembrandt's late tenderness and Velázquez's courtesy of war show how different the two countries were, and how great their painters.",
    works: ["View of Delft", "The Art of Painting", "The Jewish Bride", "The Surrender of Breda"] }
);
