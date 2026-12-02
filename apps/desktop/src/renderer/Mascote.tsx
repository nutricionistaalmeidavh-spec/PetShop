import { CalendarDays, ChartNoAxesCombined, Check, Heart, Package, PawPrint, Search } from 'lucide-react';

export type CenaMascote = 'boas-vindas' | 'agenda' | 'resultados' | 'busca' | 'estoque' | 'sucesso';

/** Vetorização da arte aprovada: gato laranja à frente do cão verde-petróleo. */
export function Mascote({
  cena = 'boas-vindas',
  compacto = false
}: {
  cena?: CenaMascote;
  compacto?: boolean;
}) {
  const Icon = {
    'boas-vindas': Heart,
    agenda: CalendarDays,
    resultados: ChartNoAxesCombined,
    busca: Search,
    estoque: Package,
    sucesso: Check
  }[cena];
  return (
    <div className={'mascote-pet mascote-' + cena + (compacto ? ' compacto' : '')} aria-hidden="true">
      {!compacto && (
        <span className="mascote-cena">
          <Icon size={30} strokeWidth={1.8} />
        </span>
      )}
      <svg viewBox="0 0 200 180" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
        <ellipse cx="101" cy="171" rx="98" ry="7" fill="#eadcc8" opacity=".55" />
        <path
          fill="#00877f"
          fillRule="evenodd"
          d="M80 98 75 101 78 112 78 104Z M176 96 184 102 191 113 193 120 193 134 190 144 185 152 176 160 169 163 164 163 163 162 166 159 170 148 174 144 180 129 180 112 175 98Z M114 52 112 51 109 56 104 56 101 51 104 48 105 44 103 42 100 42 92 45 92 48 99 53 98 57 92 59 89 56 87 58 92 62 96 62 101 58 104 59 111 58Z M73 43 76 44 76 41 78 39 82 39 85 42 87 40 83 36 78 36 74 39Z M107 36 108 37 112 31 115 31 118 34 120 34 120 31 115 28 112 28 108 31Z M81 9 68 20 60 34 59 45 61 50 63 51 62 47 63 38 70 24 82 13 96 7 115 6 129 10 142 18 152 30 154 35 154 42 149 48 144 49 138 45 131 28 121 18 120 21 128 30 134 45 134 49 131 57 122 67 111 73 93 74 89 72 91 80 94 78 107 78 122 72 131 64 137 78 155 99 164 115 168 131 168 142 165 153 154 164 151 165 124 165 123 164 123 150 125 137 131 125 144 114 140 113 133 117 124 129 120 144 119 163 117 165 105 165 103 163 103 116 100 117 99 163 97 165 88 165 86 163 84 140 84 151 82 158 83 164 77 167 87 169 151 169 156 167 169 167 177 164 187 156 194 144 197 132 197 122 195 113 190 103 179 93 172 90 168 90 168 93 174 104 177 117 177 125 173 137 171 134 170 121 163 104 157 95 144 81 137 70 134 60 138 50 141 52 150 52 157 45 158 35 153 24 142 13 136 9 120 3 113 2 96 3Z"
        />
        <path
          fill="#e87414"
          fillRule="evenodd"
          d="M72 84 77 89 79 89Z M73 80 74 82 81 84 83 83Z M38 76 35 75 28 77 30 78Z M47 76 47 79 51 82 56 81 59 84 65 82 65 80 60 82 57 79 61 75 61 73 59 72 54 72 54 75 56 77 53 80 51 80Z M65 73 67 74 69 72 72 72 74 76 76 76 76 73 73 70 68 70Z M27 70 27 71 38 73 37 71 31 69Z M39 66 41 67 45 65 48 69 50 69 49 65 46 63 42 63Z M50 39 56 48 57 54 65 56 72 51 75 51 77 53 80 68 86 77 86 84 82 91 77 95 68 98 77 124 79 136 79 153 76 161 73 164 68 166 67 162 70 138 70 131 68 130 66 136 64 164 62 166 56 166 54 127 52 126 51 127 51 165 42 166 40 159 39 143 35 133 28 127 27 129 32 135 35 142 37 165 22 166 15 163 9 157 6 150 6 138 12 123 35 93 35 91 30 88 23 79 22 76 23 67 30 59 38 55 42 46 47 40Z M50 35 46 36 40 42 35 52 26 57 22 61 19 67 18 75 20 82 30 94 10 119 6 126 2 139 2 149 7 161 14 167 23 170 69 170 78 165 82 156 83 151 82 131 79 117 73 101 81 97 88 89 90 82 89 75 83 65 83 60 80 51 75 47 70 48 64 52 61 51 56 40Z"
        />
      </svg>
    </div>
  );
}

export function PetLoading({
  texto = 'Carregando…',
  skeleton = false
}: {
  texto?: string;
  skeleton?: boolean;
}) {
  return (
    <div className="pet-loading" role="status" aria-live="polite">
      <span className="pet-patinhas" aria-hidden="true">
        <PawPrint />
        <PawPrint />
        <PawPrint />
      </span>
      <span>{texto}</span>
      {skeleton && (
        <span className="pet-skeleton" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </div>
  );
}
