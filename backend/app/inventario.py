"""Red de ejemplo. Son equipos, zonas y clientes inventados."""
ISPS = [
    ("Fibra Norte (demo)", "norte", [
        ("OLT-Norte-1", "Huawei", "MA5800-X7", 16101, "huawei_ma5800",
         [("0/1/0", "Centro", 64), ("0/1/1", "La Aurora", 48), ("0/1/2", "El Bosque", 52), ("0/1/3", "Vía Quevedo", 40)]),
        ("OLT-Norte-2", "ZTE", "C320", 16102, "zte_c300",
         [("1/2/1", "Los Rosales", 56), ("1/2/2", "Las Palmas", 44), ("1/2/3", "Vía Chone", 38)]),
    ]),
    ("Red Sur (demo)", "sur", [
        ("OLT-Sur-1", "ZTE", "C320", 16103, "zte_c300", [("1/1/1", "San Miguel", 60), ("1/1/2", "El Paraíso", 34)]),
        ("OLT-Sur-2", "Huawei", "MA5608T", 16104, "huawei_ma5800", [("0/1/0", "Las Lomas", 46)]),
    ]),
]
