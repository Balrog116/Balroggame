# nahrávka: [(věta, od s, do s, barva)] – časy slov hlásí ElevenLabs; barva = (výška, dozvuk, vrčení, hlubší dvojník)
KOUZ = (0.95, 0.35, 0, 0)
STIN, OKO = (0.80, 0.95, 0.25, 0.7), (0.72, 1.0, 0.45, 0.9)
SKRET, SKURUT = (0.92, 0.25, 0.35, 0), (0.78, 0.3, 0.7, 0.25)
LIDE = (0.97, 0.25, 0, 0)
BAL, SAR, DRAK, ENT = (0.80, 0.8, 0.6, 0.75), (0.92, 0.55, 0, 0.1), (0.74, 0.9, 0.45, 0.6), (0.72, 0.6, 0.3, 0.5)
HLASY = {
    "gandalf": [
        ("gandalf_most", 0.10, 3.85, (0.95, 0.7, 0, 0.15)), ("gandalf_pad", 4.86, 7.20, KOUZ), ("gandalf_jezero", 8.14, 12.3, KOUZ), ("gandalf_vrchol", 12.6, 15.25, KOUZ),
        ("gandalf_smrt", 16.22, 17.7, KOUZ), ("bily_prichod", 18.62, 22.4, (0.93, 0.8, 0, 0.12)), ("bily_smrt", 23.62, 25.7, (0.93, 0.9, 0, 0)),
    ],
    "stin": [
        ("angmar_prichod", 0.07, 3.6, STIN), ("okridlenec_prichod", 3.6, 5.85, STIN), ("nazgul_prichod", 5.86, 9.40, STIN), ("nazgul_smrt", 9.40, 10.78, STIN),
        ("khamul_prichod", 10.78, 13.69, STIN), ("sauron_prichod", 13.75, 17.62, OKO), ("sauron_smrt", 17.67, 19.4, OKO),
    ],
    "skret": [
        ("ugluk_prichod", 0.07, 3.15, SKURUT), ("usta_prichod", 3.25, 6.3, (0.86, 0.7, 0.4, 0.4)), ("skret_strach", 6.38, 8.2, SKRET), ("trpaslik_boj", 8.29, 11.82, (0.86, 0.35, 0.15, 0)),
        ("skret_boj", 11.9, 13.7, (1.04, 0.25, 0.4, 0)),
    ],
    "lide": [
        ("aragorn_prichod", 0.14, 4.5, LIDE), ("aragorn_smrt", 4.70, 6.97, LIDE), ("glorfindel_prichod", 7.02, 10.8, (1.0, 0.5, 0, 0)), ("glorfindel_smrt", 11.05, 12.98, (1.0, 0.5, 0, 0)),
        ("legolas_boj", 13.03, 15.3, (1.05, 0.3, 0, 0)),
    ],
    "zena": [
        ("odula_prichod", 0.07, 3.5, (0.84, 0.8, 0.3, 0.5)), ("prolog1", 3.59, 11.2, (0.97, 0.6, 0, 0)), ("prolog2", 11.3, 15.22, (0.97, 0.6, 0, 0)),
        ("prolog3", 15.23, 19.6, (0.97, 0.6, 0, 0)), ("prolog4", 19.85, 22.9, (0.97, 0.6, 0, 0)), ("prolog5", 23.03, 25.12, (0.95, 0.8, 0, 0.2)),
    ],
    "balrog1": [
        ("b_moria", 0.24, 3.95, BAL),
        ("b_most", 4.2, 6.95, BAL),
        ("b_pad", 7.1, 8.85, BAL),
        ("b_jezero", 9, 11.24, BAL),
        ("b_vrchol", 11.26, 13.55, BAL),
        ("b_let", 13.57, 15.15, BAL),
        ("b_hvozd", 15.17, 18.27, BAL),
        ("b_angmar", 18.28, 20.91, BAL),
        ("b_glorfindel", 20.92, 24.35, BAL),
        ("b_ugluk", 24.37, 27.15, BAL),
        ("b_saruman", 27.2, 29.87, BAL),
        ("b_strom", 29.88, 32.04, BAL),
        ("b_smak", 32.05, 34.5, BAL),
    ],
    "balrog2": [
        ("b_odula", 0.08, 3.7, BAL),
        ("b_nazgul", 3.87, 6.95, BAL),
        ("b_aragorn", 7.08, 9.85, BAL),
        ("b_usta", 10, 12.1, BAL),
        ("b_khamul", 12.4, 14.3, BAL),
        ("b_sauron", 14.6, 17.75, BAL),
        ("b_popel", 18.05, 18.8, BAL),
        ("b_dalsi", 19.08, 19.8, BAL),
        ("b_hor", 20.05, 20.75, BAL),
        ("b_nikdo", 20.92, 22.35, BAL),
        ("b_smrt", 22.52, 24.6, BAL),
        ("b_sin", 24.84, 27.15, BAL),
        ("b_kov", 27.32, 29.9, BAL),
    ],
    "starci": [
        ("saruman_prichod", 0.16, 5.6, SAR),
        ("saruman_smrt", 5.74, 7.55, SAR),
        ("smak_prichod", 7.75, 12.9, DRAK),
        ("smak_smrt", 13.02, 14.87, DRAK),
        ("strom_prichod", 14.96, 19.58, ENT),
        ("strom_smrt", 19.66, 21.9, ENT),
    ],
}
