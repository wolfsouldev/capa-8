import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Cuál es la distancia máxima de un tramo de cable de cobre Ethernet?', opts: ['50 m', '100 m', '500 m', 'No tiene límite'], a: 1, why: 'Todas las categorías de cobre (Cat5e, Cat6, Cat6A) tienen el mismo límite: 100 m por tramo.' },
  { kind: 'many', q: 'Marca los casos en los que conviene usar fibra óptica.', opts: ['Unir dos edificios a 200 m', 'Llevar red a una cámara PoE', 'Un enlace de 5 km entre sedes', 'Un enlace junto a motores sin necesidad de PoE'], a: [0, 2, 3], why: 'Fibra para distancia, para salir del edificio y contra el ruido. Pero no lleva corriente: la cámara PoE necesita cobre.' },
  { q: '¿Por qué los hilos de un cable UTP van trenzados por pares?', opts: ['Para que el cable sea más flexible', 'Para que el ruido entre igual en los dos hilos y se cancele', 'Para ahorrar cobre'], a: 1, why: 'Cada par lleva la señal y su inversa. El ruido afecta igual a los dos y el receptor lo cancela al restar.' },
  { kind: 'order', q: 'Ordena los colores de los pines 1 a 4 en la norma T568B.', opts: ['blanco-naranja', 'naranja', 'blanco-verde', 'azul'], why: 'T568B: blanco-naranja, naranja, blanco-verde, azul, blanco-azul, verde, blanco-marrón, marrón.' },
];
