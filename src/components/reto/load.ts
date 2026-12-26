// Carga solo las preguntas y los laboratorios que salieron en el sorteo.
import type { Component } from 'svelte';
import type { QuizQ } from '../../modules/types';
import type { Item, LabItem, QItem } from '../../engine/reto';
import { dirOf } from '../../modules/dirs';

const QUIZ = import.meta.glob<{ QUIZ: QuizQ[] }>('../../modules/*/quiz.ts');
const LABS = import.meta.glob<{ default: Component<any> }>('../../modules/*/Lab.svelte');

export type Loaded = (QItem & { q: QuizQ }) | (LabItem & { Lab: Component<any> });
export const loadItems = (items: Item[]): Promise<Loaded[]> =>
  Promise.all(
    items.map(async (it): Promise<Loaded> => {
      const dir = `../../modules/${dirOf(it.mod)}`;
      return it.kind === 'q' ? { ...it, q: (await QUIZ[`${dir}/quiz.ts`]()).QUIZ[it.k] } : { ...it, Lab: (await LABS[`${dir}/Lab.svelte`]()).default };
    }),
  );
