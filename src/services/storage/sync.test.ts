import { BroadcastChannel as NodeBroadcastChannel } from 'node:worker_threads'
import { createSyncChannel } from './sync'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createSyncChannel', () => {
  it('is undefined when the browser has no BroadcastChannel', () => {
    vi.stubGlobal('BroadcastChannel', undefined)
    expect(createSyncChannel()).toBeUndefined()
  })

  it('delivers revisions to other channels, not to the sender, and ignores foreign messages', async () => {
    vi.stubGlobal('BroadcastChannel', NodeBroadcastChannel)
    const name = `test-${crypto.randomUUID()}`
    const a = createSyncChannel(name)!
    const b = createSyncChannel(name)!
    const foreign = new NodeBroadcastChannel(name)
    const atA: number[] = []
    const atB: number[] = []
    a.listen((r) => atA.push(r))
    b.listen((r) => atB.push(r))
    foreign.postMessage('hello')
    foreign.postMessage({ revision: 'x' })
    a.post(7)
    await vi.waitFor(() => expect(atB).toEqual([7]))
    expect(atA).toEqual([])
    foreign.close()
    b.close()
    a.close()
    expect(() => a.post(8)).not.toThrow()
  })
})
