// Station codes for the sheet's cities that the sheet lists without a station, and the places with no railway
// station (said honestly, with the nearest city that has one where it is clear).
export const SHEET_CITY_CODES: Record<string, string> = {
  Ahilyanagar: "ANG", Alappuzha: "ALLP", Alwar: "AWR", Ambikapur: "ABKP", Anantapur: "ATP", Anantnag: "ANT", Angul: "ANGL", Ballari: "BAY",
  Baramulla: "BRML", Baripada: "BPO", Bhadrak: "BHC", Bhilai: "DURG", Bhilwara: "BHL", "Bihar Sharif": "BEHS",
  Bongaigaon: "NBQ", Chittorgarh: "COR", Cuddalore: "CUPJ", Darjeeling: "DJ", Dewas: "DWX", Dharmanagar: "DMR",
  Digha: "DGHA", Dindigul: "DG", Dispur: "GHY", Eluru: "EE", Giridih: "GRD", "H. Nizamuddin": "NDLS", Hassan: "HAS",
  Hisar: "HSR", Hoshiarpur: "HSX", Itanagar: "NHLN", Jagdalpur: "JDB", Jharsuguda: "JSG", Jorhat: "JTTN",
  Junagadh: "JND", Kadapa: "HX", Kalaburagi: "KLBG", Kanchipuram: "CJ", Kapurthala: "KXH", Karaikal: "KIK",
  Karimnagar: "KRMR", Karnal: "KUN", Kasaragod: "KGQ", Kashipur: "KPV", Kathua: "KTHU", Khammam: "KMT",
  Khandwa: "KNW", Kishanganj: "KNE", Kolar: "KQZ", Koppal: "KBL", Korba: "KRBA", Kottayam: "KTYM", Kurnool: "KRNT",
  Kurukshetra: "KKDE", Latur: "LUR", "Lokmanya Tilak (T)": "CSMT", Mahbubnagar: "MBNR", Mahe: "MAHE", Mau: "MAU",
  Moga: "MOGA", Mohali: "SASN", Morbi: "MVI", Muzaffarnagar: "MOZ", Nagercoil: "NCJ", Nalgonda: "NLDA", Narela: "NDLS",
  Nizamabad: "NZB", Nizamuddin: "NDLS", Ongole: "OGL", Pali: "PMY", Purnia: "PRNA", Raigarh: "RIG", Ramagundam: "RDM",
  Rohini: "NDLS", Rudrapur: "RUPC", Sabarmati: "ADI", Saharsa: "SHC", Satara: "STR", Shivamogga: "SMET", Sikar: "SIKR",
  Sitapur: "STP", Sonipat: "SNP", Srikakulam: "CHE", "Tarn Taran": "TTO", Thoothukudi: "TN", Tiruppur: "TUP",
  Tumakuru: "TK", Una: "UHL", Unnao: "ON", Varkala: "VAK", Vijayapura: "BJP",
};

/** Places with no railway station: [nearest station code with one, if clear] */
export const NO_STATION: Record<string, string | null> = {
  Agatti: null, Aizawl: null, Almora: "KGM", Asirker: null, "Car Nicobar": null, Champhai: null, Churachandpur: null,
  Daman: "VAPI", Dharamshala: "PTK", Diu: null, Gangtok: "NJP", Gyalshing: "NJP", Hamirpur: "UHL", Hazaribagh: null,
  Imphal: null, Kailashahar: null, Kargil: null, Kavaratti: null, Kohima: "DMV", Kullu: null, Leh: null, Lunglei: null,
  Malappuram: null, Manali: null, Mandi: null, Mangan: "NJP", Mapusa: "MAO", Mayabunder: null, Minicoy: null,
  Mokokchung: null, Nagaon: null, Namchi: "NJP", Noida: "NDLS", Nongstoin: null, Panaji: "MAO", Panchkula: "CDG",
  Pasighat: null, Pithoragarh: "KGM", Rajouri: "JAT", Ramgarh: null, Serchhip: null, Shillong: "GHY", Siddipet: null,
  Silvassa: "VAPI", Sopore: "BRML", "Sri Vijaya Puram": null, Tawang: null, Tezpur: null, Thoubal: null, Tuensang: null,
  Tura: null, Yanam: null, Ziro: null,
};
