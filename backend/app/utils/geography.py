from typing import Dict, Iterable, List, Optional

MOROCCO_CITIES_QUARTIERS: Dict[str, List[str]] = {
    "Casablanca": [
        "Maarif",
        "Derb Sultan",
        "Gauthier",
        "Racine",
        "Anfa",
        "Bourgogne",
        "Ain Sebaa",
        "Hay Hassani",
        "Sidi Maarouf",
        "Oulfa",
        "Bernoussi",
        "Californie",
        "Oasis",
        "Bouskoura",
    ],
    "Rabat": [
        "Agdal",
        "Hassan",
        "Hay Riad",
        "Souissi",
        "Océan",
        "Akkari",
        "Yacoub El Mansour",
        "Takaddoum",
    ],
    "Marrakech": [
        "Guéliz",
        "Hivernage",
        "Médina",
        "Palmeraie",
        "Targa",
        "Massira",
        "Daoudiate",
        "Sidi Ghanem",
    ],
    "Tanger": [
        "Centre Ville",
        "Malabata",
        "Iberia",
        "Marshan",
        "Beni Makada",
        "Mesnana",
        "Boukhalef",
    ],
    "Fès": [
        "Ville Nouvelle",
        "Narjiss",
        "Saiss",
        "Atlas",
        "Médina",
        "Bensouda",
        "Zouagha",
    ],
    "Agadir": [
        "Talborjt",
        "Founty",
        "Hay Mohammadi",
        "Dakhla",
        "Sonaba",
        "Anza",
        "Tikiouine",
    ],
    "Mohammedia": [
        "Parc",
        "Alia",
        "El Wafa",
        "Monica",
        "Rachidia",
    ],
    "Kénitra": [
        "Centre Ville",
        "Mimosa",
        "Bir Rami",
        "Ouled Oujih",
        "Saknia",
    ],
    "Meknès": [
        "Hamria",
        "Marjane",
        "Belle Vue",
        "Zitoune",
        "Ouislane",
    ],
    "Oujda": [
        "Centre Ville",
        "Lazaret",
        "Hay Al Qods",
        "Sidi Yahya",
    ],
    "Salé": [
        "Tabriquet",
        "Hay Salam",
        "Bettana",
        "Laayayda",
    ],
    "Tétouan": [
        "Centre Ville",
        "Martil",
        "M'diq",
        "Sania Ramel",
    ],
}


def normalize_str_list(items: Optional[Iterable[str]] = None) -> List[str]:
    """Normalize and deduplicate a list of strings case-insensitively while preserving order."""
    if not items:
        return []
    result: List[str] = []
    seen: set[str] = set()
    for item in items:
        if not isinstance(item, str):
            continue
        cleaned = " ".join(item.strip().split())
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


def match_canonical_item(requested: str, allowed: List[str]) -> Optional[str]:
    """Case-insensitive match against an allowed list."""
    cleaned = " ".join((requested or "").strip().split()).lower()
    if not cleaned:
        return None
    for item in allowed:
        if item.lower() == cleaned:
            return item
    return None


def infer_city_for_quartier(quartier: str, city_quartiers: Optional[Dict[str, List[str]]] = None) -> str:
    """Infer the city for a given quartier from user's city_quartiers or catalog."""
    q_low = " ".join((quartier or "").strip().split()).lower()
    if not q_low:
        return ""
    if city_quartiers:
        for city, q_list in city_quartiers.items():
            if any(q.lower() == q_low for q in q_list):
                return city
    for city, q_list in MOROCCO_CITIES_QUARTIERS.items():
        if any(q.lower() == q_low for q in q_list):
            return city
    return ""


def build_geography_catalog(extra_city_quartiers: Optional[Dict[str, List[str]]] = None) -> Dict[str, List[str]]:
    """Return Moroccan cities and quartiers merged with any custom DB entries without duplicates."""
    catalog: Dict[str, List[str]] = {
        city: list(quartiers) for city, quartiers in MOROCCO_CITIES_QUARTIERS.items()
    }
    if extra_city_quartiers:
        for raw_city, raw_qs in extra_city_quartiers.items():
            city_clean = " ".join((raw_city or "").strip().split())
            if not city_clean:
                continue
            existing_city = match_canonical_item(city_clean, list(catalog.keys())) or city_clean
            merged = normalize_str_list([*catalog.get(existing_city, []), *(raw_qs or [])])
            catalog[existing_city] = merged
    return catalog

