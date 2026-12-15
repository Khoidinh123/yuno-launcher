export function createPreviewLoop(options: {
 request: (callback: FrameRequestCallback) => number
 cancel: (id: number) => void
 render: () => void
 maxFps?: number
}): {setActive(value: boolean): void; dispose(): void}
