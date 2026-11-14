// The few WebExtension APIs the Benos devtools use, typed by hand to avoid a
// dependency. Firefox provides the same `chrome.*` namespace.
declare namespace chrome {
  namespace runtime {
    interface MessageSender {
      tab?: { id?: number; url?: string }
      frameId?: number
      url?: string
    }
    interface Port {
      readonly name: string
      readonly sender?: MessageSender
      postMessage(message: unknown): void
      disconnect(): void
      onMessage: {
        addListener(listener: (message: never, port: Port) => void): void
      }
      onDisconnect: { addListener(listener: (port: Port) => void): void }
    }
    function connect(info: { name: string }): Port
    const onConnect: { addListener(listener: (port: Port) => void): void }
    const lastError: { message?: string } | undefined
  }
  namespace scripting {
    interface InjectionTarget {
      tabId: number
      frameIds?: number[]
    }
    function executeScript(injection: {
      target: InjectionTarget
      world?: 'MAIN' | 'ISOLATED'
      files?: string[]
      func?: (...args: never[]) => unknown
      args?: unknown[]
    }): Promise<unknown[]>
    interface RegisteredContentScript {
      id: string
      matches?: string[]
      js?: string[]
      runAt?: 'document_start' | 'document_end' | 'document_idle'
      world?: 'MAIN' | 'ISOLATED'
      allFrames?: boolean
      persistAcrossSessions?: boolean
    }
    function registerContentScripts(
      scripts: RegisteredContentScript[],
    ): Promise<void>
    function getRegisteredContentScripts(): Promise<RegisteredContentScript[]>
  }
  namespace tabs {
    interface Tab {
      id?: number
      url?: string
    }
    function get(tabId: number): Promise<Tab>
    function reload(tabId: number): Promise<void>
    function query(info: { url?: string | string[] }): Promise<Tab[]>
    const onRemoved: { addListener(listener: (tabId: number) => void): void }
  }
  namespace action {
    function setBadgeText(details: {
      tabId?: number
      text: string
    }): Promise<void>
    function setBadgeBackgroundColor(details: {
      tabId?: number
      color: string
    }): Promise<void>
    function setTitle(details: { tabId?: number; title: string }): Promise<void>
  }
  namespace permissions {
    function request(permissions: { origins: string[] }): Promise<boolean>
    function contains(permissions: { origins: string[] }): Promise<boolean>
  }
  namespace devtools {
    namespace inspectedWindow {
      const tabId: number
      function eval(
        expression: string,
        callback?: (result: unknown, exception?: unknown) => void,
      ): void
    }
    namespace panels {
      const themeName: string
      function create(
        title: string,
        iconPath: string,
        pagePath: string,
        callback?: (panel: unknown) => void,
      ): void
      namespace elements {
        function createSidebarPane(
          title: string,
          callback: (pane: { setPage(path: string): void }) => void,
        ): void
        const onSelectionChanged: {
          addListener(listener: () => void): void
          removeListener(listener: () => void): void
        }
      }
    }
  }
}
