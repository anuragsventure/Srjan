// Sorts works into the groups used by the room filters.
import { norm } from './text.js?v=2e1def40d4';

export const regionOf = p => { const s = norm([p.loc, p.t, p.artist && p.artist.from].join(' ')); if (/india|delhi|jaipur|rajasthan|kerala|tamil|gujarat|maharashtra|uttar|madhya|odisha|karnataka|telangana|west bengal|punjab|haryana|assam|goa|kashmir|ladakh|bihar|jharkhand|chhattisgarh|uttarakhand|himachal|andhra|mumbai|kolkata|chennai|hyderabad|ahmedabad|varanasi|lucknow|agra|mysore|udaipur|jodhpur|jaisalmer|bikaner|amer|chettinad|hampi|khajuraho|konark|puri|madurai|thanjavur|sanchi|ellora|ajanta|fatehpur|golconda|bijapur|mandu|orchha|gwalior|kutch|paithan|patan|kolhapur/.test(s)) return 'India'; if (/france|paris|spain|italy|rome|germany|england|london|britain|netherlands|dutch|austria|vienna|portugal|greece|turkey|istanbul|czech|poland|hungary|belgium|switzerland|denmark|sweden|norway|finland|ireland|scotland|wales|europe/.test(s)) return 'Europe'; if (/america|united states|usa|new york|chicago|california|mexico|peru|brazil|canada|argentina|chile/.test(s)) return 'Americas'; if (/china|japan|korea|thailand|cambodia|indonesia|java|bali|vietnam|myanmar|nepal|bhutan|sri lanka|iran|persia|iraq|egypt|morocco|uzbekistan|samarkand|asia/.test(s)) return 'Asia and beyond'; return 'World'; };
export const typeOf = p => { const s = norm([p.t, p.mv, p.med].join(' ')); if (/temple|stupa|mosque|church|cathedral|monastery|shrine/.test(s)) return 'Temples and sacred places'; if (/fort|palace|mahal|haveli|mansion|castle/.test(s)) return 'Palaces, forts and havelis'; if (/stepwell|observator|bridge|station|tomb|mausoleum/.test(s)) return 'Stepwells, tombs and landmarks'; if (/house|home|bungalow|villa|interior|room|hall|courtyard/.test(s)) return 'Homes and interiors'; return 'Great buildings'; };
export const eraOf = p => p.yr < 1500 ? 'Before 1500' : p.yr < 1800 ? '1500 to 1799' : p.yr < 1900 ? '1800 to 1899' : '1900 onward';
export const roomOf = p => { const s = norm([p.t, p.med, p.s].join(' ')); if (/living|drawing|lounge/.test(s)) return 'Living room'; if (/bedroom/.test(s)) return 'Bedroom'; if (/kitchen|dining/.test(s)) return 'Kitchen and dining'; if (/courtyard|terrace|balcony|garden/.test(s)) return 'Courtyard and outdoors'; return 'Whole home'; };
export const cityOf = p => (p.loc || '').split(',')[0].trim() || 'Not stated';
export const styleOf = p => p.med || p.mv || 'Featured';

/* filters of each page: label, how a work is sorted into groups, wording for "no filter" */
export const FILTERS = {
  architecture: [['Region', regionOf, 'All regions'], ['Building type', typeOf, 'All building types'], ['Era', eraOf, 'All eras']],
  living: [['Room', roomOf, 'All rooms'], ['City', cityOf, 'All cities'], ['Style', styleOf, 'All styles']],
  Art: [['Period', eraOf, 'All periods'], ['Region', regionOf, 'All regions'], ['Medium', p => p.med, 'All mediums']],
  Design: [['Category', p => p.mv, 'All categories'], ['Material', p => p.med, 'All materials'], ['Region', regionOf, 'All regions']]
};
