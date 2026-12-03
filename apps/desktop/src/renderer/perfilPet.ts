import type { Porte } from '@petshop/domain';

export type PetReferencia = {
  id: number;
  tutorId?: number;
  nome: string;
  tutor: string;
  especie?: string;
  raca?: string | null;
  porte?: Porte;
  temFoto?: boolean;
  alergias?: string | null;
  temperamento?: string | null;
  telefone?: string;
};
