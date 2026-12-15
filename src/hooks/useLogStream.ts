import { useEffect, useRef } from "react"

export interface UseLogStreamOptions {
    clusterName: string
    levelName: string
    onLog: (line: string) => void
    onError?: (err: Event) => void
    onOpen?: () => void
}

export function logStreamUrl(clusterName: string, levelName: string): string | null {
    if (!clusterName || !levelName) return null
    return `/api/game/log/stream?clusterName=${encodeURIComponent(clusterName)}&levelName=${encodeURIComponent(levelName)}`
}

export function useLogStream(options: UseLogStreamOptions) {
    const { clusterName, levelName, onLog, onError, onOpen } = options

    // 防止回调变化导致重复创建 EventSource
    const onLogRef = useRef(onLog)
    const onErrorRef = useRef(onError)
    const onOpenRef = useRef(onOpen)

    useEffect(() => {
        onLogRef.current = onLog
        onErrorRef.current = onError
        onOpenRef.current = onOpen
    }, [onLog, onError, onOpen])

    useEffect(() => {
        const url = logStreamUrl(clusterName, levelName)
        if (!url) return

        const es = new EventSource(url)

        es.addEventListener("open", () => {
            onOpenRef.current?.()
        })

        es.addEventListener("log", (e: MessageEvent<string>) => {
            onLogRef.current(e.data)
        })

        es.addEventListener("error", (e) => {
            onErrorRef.current?.(e)
        })

        return () => {
            es.close()
        }
    }, [clusterName, levelName])
}