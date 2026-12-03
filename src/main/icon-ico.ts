// 把渲染进程画好的若干尺寸位图拼成多尺寸 .ico。
//
// 资源管理器读不出 ≤128 的 PNG 帧，会静默退回 exe 图标，所以小尺寸一律写成
// 32bpp DIB + AND 掩码，只有 256 用 PNG（Windows 对 jumbo 尺寸的惯例）。

export interface IconFrame {
    /** 边长，必须 16/24/32/48/64/128 之一。 */
    size: number
    /** size*size*4 的 RGBA 字节，行优先。 */
    rgba: Buffer
}

const MAX_SIMPLE_SIZE = 128

function dibFrame(frame: IconFrame): Buffer {
    const { size, rgba } = frame
    if (rgba.length !== size * size * 4) {
        throw new Error(`frame ${size}: expected ${size * size * 4} bytes, got ${rgba.length}`)
    }
    const header = Buffer.alloc(40)
    header.writeUInt32LE(40, 0)
    header.writeInt32LE(size, 4)
    header.writeInt32LE(size * 2, 8) // XOR + AND 两半
    header.writeUInt16LE(1, 12)
    header.writeUInt16LE(32, 14)
    header.writeUInt32LE(0, 16)
    header.writeUInt32LE(size * size * 4, 20)

    const xor = Buffer.alloc(size * size * 4)
    for (let y = 0; y < size; y++) {
        const srcRow = (size - 1 - y) * size * 4
        const dstRow = y * size * 4
        for (let x = 0; x < size; x++) {
            const s = srcRow + x * 4
            const d = dstRow + x * 4
            xor[d] = rgba[s + 2]
            xor[d + 1] = rgba[s + 1]
            xor[d + 2] = rgba[s]
            xor[d + 3] = rgba[s + 3]
        }
    }

    const stride = Math.ceil(size / 32) * 4
    const mask = Buffer.alloc(stride * size)
    for (let y = 0; y < size; y++) {
        const srcRow = (size - 1 - y) * size * 4
        const dstRow = y * stride
        for (let x = 0; x < size; x++) {
            if (rgba[srcRow + x * 4 + 3] === 0) {
                mask[dstRow + (x >> 3)] |= 0x80 >> (x & 7)
            }
        }
    }

    return Buffer.concat([header, xor, mask])
}

/** frames 按尺寸升序；png256 为 256×256 的 PNG 字节，用作最后一帧。 */
export function buildIco(frames: IconFrame[], png256: Buffer): Buffer {
    const sorted = [...frames]
        .filter(frame => frame.size <= MAX_SIMPLE_SIZE)
        .sort((a, b) => a.size - b.size)
    const payloads = sorted.map(frame => ({ size: frame.size, data: dibFrame(frame) }))
    payloads.push({ size: 256, data: png256 })

    const count = payloads.length
    let offset = 6 + 16 * count
    const directory = Buffer.alloc(6 + 16 * count)
    directory.writeUInt16LE(0, 0)
    directory.writeUInt16LE(1, 2)
    directory.writeUInt16LE(count, 4)
    const body: Buffer[] = []
    payloads.forEach((payload, index) => {
        const at = 6 + index * 16
        directory.writeUInt8(payload.size === 256 ? 0 : payload.size, at)
        directory.writeUInt8(payload.size === 256 ? 0 : payload.size, at + 1)
        directory.writeUInt8(0, at + 2)
        directory.writeUInt8(0, at + 3)
        directory.writeUInt16LE(1, at + 4)
        directory.writeUInt16LE(32, at + 6)
        directory.writeUInt32LE(payload.data.length, at + 8)
        directory.writeUInt32LE(offset, at + 12)
        body.push(payload.data)
        offset += payload.data.length
    })
    return Buffer.concat([directory, ...body])
}
