import { Mascote, type CenaMascote } from './Mascote.tsx';
import { useState } from 'react';
import {
  Bath,
  Wind,
  Bone,
  CalendarCheck,
  Cat,
  CheckCircle,
  Clock,
  Dog,
  Droplets,
  Package,
  PawPrint,
  Scissors,
  ShoppingBag,
  Truck,
  XCircle
} from 'lucide-react';

export function PetAvatar({
  especie,
  pequeno = false,
  nome,
  foto
}: {
  especie?: string;
  pequeno?: boolean;
  nome?: string;
  foto?: string;
}) {
  const [falha, setFalha] = useState('');
  const Icon = especie === 'cao' ? Dog : especie === 'gato' ? Cat : PawPrint;
  const classe = especie === 'gato' ? 'pet-avatar-gato' : 'pet-avatar-padrao';
  return (
    <span
      className={'pet-avatar ' + classe + (pequeno ? ' pequeno' : '')}
      aria-hidden="true"
      data-testid="pet-avatar"
    >
      {foto && falha !== foto ? (
        <img src={foto} alt="" loading="lazy" onError={() => setFalha(foto)} />
      ) : nome?.trim() ? (
        <span className="ds-inicial">{Array.from(nome.trim())[0]?.toLocaleUpperCase('pt-BR')}</span>
      ) : (
        <Icon size={pequeno ? 17 : 25} />
      )}
    </span>
  );
}

export function EtapaIcone({ status }: { status: string }) {
  const icones: Record<string, typeof PawPrint> = {
    agendado: Clock,
    confirmado: CalendarCheck,
    check_in: PawPrint,
    em_banho: Bath,
    em_secagem: Wind,
    em_tosa: Scissors,
    pronto: CheckCircle,
    entregue: ShoppingBag,
    faltou: XCircle,
    cancelado: XCircle
  };
  const Icon = icones[status] ?? PawPrint;
  return <Icon size={15} aria-hidden="true" />;
}

export function ServicoIcone({ categoria }: { categoria: string }) {
  const icones: Record<string, typeof PawPrint> = {
    banho: Bath,
    tosa: Scissors,
    banho_tosa: Scissors,
    hidratacao: Droplets
  };
  const Icon = icones[categoria] ?? PawPrint;
  return (
    <span className="pet-avatar pequeno" aria-hidden="true">
      <Icon size={17} />
    </span>
  );
}

export function ProdutoIcone({
  categoria,
  nome = '',
  foto
}: {
  categoria: string;
  nome?: string;
  foto?: string;
}) {
  const [falha, setFalha] = useState('');
  const texto = (categoria + ' ' + nome)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const Icon = /racao|aliment|petisco|biscoito|sache/.test(texto)
    ? Bone
    : /higiene|shampoo|banho|condicionador|perfume/.test(texto)
      ? Bath
      : /gato|areia/.test(texto)
        ? Cat
        : /coleira|guia|brinquedo|cama|acessorio/.test(texto)
          ? Dog
          : Package;
  return (
    <span className="pet-avatar pequeno" aria-hidden="true">
      {foto && falha !== foto ? (
        <img src={foto} alt="" loading="lazy" onError={() => setFalha(foto)} />
      ) : (
        <Icon size={17} />
      )}
    </span>
  );
}

export function TaxiPetIcone() {
  return (
    <span className="taxi-pet-icone" aria-hidden="true">
      <Truck size={20} />
      <PawPrint size={10} />
    </span>
  );
}

export function IlustracaoPet({ cena = 'boas-vindas' }: { cena?: CenaMascote }) {
  return (
    <div className="ilustracao-pet">
      <Mascote cena={cena} />
    </div>
  );
}
