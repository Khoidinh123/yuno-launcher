import type { Ref } from 'vue'

import { createContext } from '../../providers/create-context'

export interface SkinRenderBudget {
	active: Ref<boolean>
	maxFps: number
	pixelRatio: number
}

export const [injectSkinRenderBudget, provideSkinRenderBudget] =
	createContext<SkinRenderBudget>('SkinRenderBudget')
