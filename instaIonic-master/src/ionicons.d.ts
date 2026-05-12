declare module 'ionicons' {
	export function addIcons(icons: Record<string, string>): void;

	export interface IonIcon {}

	export namespace Components {
		interface IonIcon {}
	}

	export namespace JSX {
		interface IonIcon {}
	}
}

declare module 'ionicons/icons' {
	export const cameraOutline: string;
	export const exitOutline: string;
	export const personAdd: string;
	export const camera: string;
	export const fileTray: string;
	export const cloudUpload: string;
}