"""
Pure-Python ISO/IEC 18004 QR Code SVG Generator (Byte mode, ECC Level M, Versions 1-10).
Zero external dependencies — generates standard scannable QR SVGs for UPI payment URIs.
"""

# GF(256) log/antilog tables for Reed-Solomon (primitive polynomial 0x11D)
EXP_TABLE = [0] * 512
LOG_TABLE = [0] * 256
_x = 1
for _i in range(255):
    EXP_TABLE[_i] = _x
    LOG_TABLE[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    EXP_TABLE[_i] = EXP_TABLE[_i - 255]


def gf_mul(a, b):
    if a == 0 or b == 0:
        return 0
    return EXP_TABLE[LOG_TABLE[a] + LOG_TABLE[b]]


def rs_generator_poly(degree):
    poly = [1]
    for i in range(degree):
        next_poly = [0] * (len(poly) + 1)
        root = EXP_TABLE[i]
        for j, coeff in enumerate(poly):
            next_poly[j] ^= coeff
            next_poly[j + 1] ^= gf_mul(coeff, root)
        poly = next_poly
    return poly


def rs_encode(data, ec_count):
    gen = rs_generator_poly(ec_count)
    res = list(data) + [0] * ec_count
    for i in range(len(data)):
        coef = res[i]
        if coef != 0:
            for j in range(1, len(gen)):
                res[i + j] ^= gf_mul(gen[j], coef)
    return res[len(data):]


# Version specs for Error Correction Level M:
# version: (total_data_codewords, ec_per_block, [(count, data_cw_per_block), ...], alignment_centers)
VERSION_SPECS_M = {
    1: (16, 10, [(1, 16)], []),
    2: (28, 16, [(1, 28)], [6, 18]),
    3: (44, 26, [(1, 44)], [6, 22]),
    4: (64, 18, [(2, 32)], [6, 26]),
    5: (86, 24, [(2, 43)], [6, 30]),
    6: (108, 16, [(4, 27)], [6, 34]),
    7: (124, 18, [(4, 31)], [6, 22, 38]),
    8: (154, 22, [(2, 38), (2, 39)], [6, 24, 42]),
    9: (182, 22, [(3, 36), (2, 37)], [6, 26, 46]),
    10: (216, 26, [(4, 43), (1, 44)], [6, 28, 50]),
}

REMAINDER_BITS = {1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0, 8: 0, 9: 0, 10: 0}


def encode_data_bits(payload_bytes, version, total_data_cw):
    bits = []

    def push_bits(val, length):
        for i in range(length - 1, -1, -1):
            bits.append((val >> i) & 1)

    # Mode indicator: Byte = 0100
    push_bits(0b0100, 4)
    # Character count indicator (8 bits for versions 1-9, 16 bits for 10+)
    cc_bits = 8 if version <= 9 else 16
    push_bits(len(payload_bytes), cc_bits)

    for b in payload_bytes:
        push_bits(b, 8)

    # Terminator up to 4 zeros
    max_bits = total_data_cw * 8
    term_len = min(4, max_bits - len(bits))
    push_bits(0, term_len)

    # Pad to byte boundary
    while len(bits) % 8 != 0:
        bits.append(0)

    # Convert to bytes and add pad bytes 0xEC, 0x11
    codewords = []
    for i in range(0, len(bits), 8):
        val = 0
        for b in bits[i : i + 8]:
            val = (val << 1) | b
        codewords.append(val)

    pad_bytes = [0xEC, 0x11]
    pad_idx = 0
    while len(codewords) < total_data_cw:
        codewords.append(pad_bytes[pad_idx % 2])
        pad_idx += 1

    return codewords


def interleave_codewords(data_cw, ec_per_block, blocks_spec):
    data_blocks = []
    ec_blocks = []
    offset = 0
    for count, block_len in blocks_spec:
        for _ in range(count):
            blk = data_cw[offset : offset + block_len]
            offset += block_len
            data_blocks.append(blk)
            ec_blocks.append(rs_encode(blk, ec_per_block))

    result = []
    max_data_len = max(len(b) for b in data_blocks)
    for i in range(max_data_len):
        for blk in data_blocks:
            if i < len(blk):
                result.append(blk[i])
    for i in range(ec_per_block):
        for blk in ec_blocks:
            result.append(blk[i])
    return result


def make_matrix(version):
    size = version * 4 + 17
    matrix = [[None] * size for _ in range(size)]
    reserved = [[False] * size for _ in range(size)]

    def set_mod(r, c, val, res=True):
        matrix[r][c] = bool(val)
        if res:
            reserved[r][c] = True

    def place_finder(r0, c0):
        for dr in range(-1, 8):
            for dc in range(-1, 8):
                r, c = r0 + dr, c0 + dc
                if 0 <= r < size and 0 <= c < size:
                    if 0 <= dr <= 6 and 0 <= dc <= 6:
                        on = (
                            dr in (0, 6)
                            or dc in (0, 6)
                            or (2 <= dr <= 4 and 2 <= dc <= 4)
                        )
                        set_mod(r, c, on)
                    else:
                        set_mod(r, c, False)

    place_finder(0, 0)
    place_finder(0, size - 7)
    place_finder(size - 7, 0)

    # Alignment patterns
    centers = VERSION_SPECS_M[version][3]
    for r in centers:
        for c in centers:
            if reserved[r][c]:
                continue
            for dr in range(-2, 3):
                for dc in range(-2, 3):
                    on = max(abs(dr), abs(dc)) != 1
                    set_mod(r + dr, c + dc, on)

    # Timing patterns
    for i in range(8, size - 8):
        val = i % 2 == 0
        if not reserved[6][i]:
            set_mod(6, i, val)
        if not reserved[i][6]:
            set_mod(i, 6, val)

    # Dark module
    set_mod(size - 8, 8, True)

    # Reserve format info areas
    for i in range(9):
        if i != 6:
            reserved[8][i] = True
            reserved[i][8] = True
    for i in range(8):
        reserved[8][size - 1 - i] = True
        if i < 7:
            reserved[size - 1 - i][8] = True

    # Version info for v >= 7
    if version >= 7:
        v_bits = version_info_bits(version)
        for i in range(18):
            bit = bool((v_bits >> i) & 1)
            r = i // 3
            c = size - 11 + (i % 3)
            set_mod(r, c, bit)
            set_mod(c, r, bit)

    return matrix, reserved, size


def version_info_bits(version):
    d = version << 12
    g = 0x1F25
    for i in range(5, -1, -1):
        if d & (1 << (i + 12)):
            d ^= g << i
    return (version << 12) | d


def format_info_bits(mask_id):
    # ECC Level M = 00
    data = (0b00 << 3) | mask_id
    d = data << 10
    g = 0x537
    for i in range(4, -1, -1):
        if d & (1 << (i + 10)):
            d ^= g << i
    return ((data << 10) | d) ^ 0x5412


def apply_format_info(matrix, size, mask_id):
    fmt = format_info_bits(mask_id)
    for i in range(15):
        bit = bool((fmt >> i) & 1)
        # Vertical + corner
        if i < 6:
            matrix[i][8] = bit
        elif i < 8:
            matrix[i + 1][8] = bit
        else:
            matrix[size - 15 + i][8] = bit
        # Horizontal
        if i < 8:
            matrix[8][size - 1 - i] = bit
        elif i < 9:
            matrix[8][7] = bit
        else:
            matrix[8][14 - i] = bit


def place_data_and_mask(matrix, reserved, size, codewords, version, mask_id):
    m = [row[:] for row in matrix]
    bits = []
    for cw in codewords:
        for i in range(7, -1, -1):
            bits.append((cw >> i) & 1)
    bits.extend([0] * REMAINDER_BITS[version])

    def mask_cond(r, c):
        if mask_id == 0: return (r + c) % 2 == 0
        if mask_id == 1: return r % 2 == 0
        if mask_id == 2: return c % 3 == 0
        if mask_id == 3: return (r + c) % 3 == 0
        if mask_id == 4: return ((r // 2) + (c // 3)) % 2 == 0
        if mask_id == 5: return ((r * c) % 2 + (r * c) % 3) == 0
        if mask_id == 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 == 0
        return (((r + c) % 2) + ((r * c) % 3)) % 2 == 0

    bit_idx = 0
    upward = True
    col = size - 1
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if upward else range(size)
        for r in rows:
            for dc in (0, -1):
                c = col + dc
                if not reserved[r][c]:
                    bit = bits[bit_idx] if bit_idx < len(bits) else 0
                    bit_idx += 1
                    m[r][c] = bool(bit) ^ mask_cond(r, c)
        upward = not upward
        col -= 2

    apply_format_info(m, size, mask_id)
    return m


def penalty_score(m, size):
    score = 0
    # Rule 1: runs of 5+ same color
    for r in range(size):
        run = 1
        for c in range(1, size):
            if m[r][c] == m[r][c - 1]:
                run += 1
                if run == 5:
                    score += 3
                elif run > 5:
                    score += 1
            else:
                run = 1
    for c in range(size):
        run = 1
        for r in range(1, size):
            if m[r][c] == m[r - 1][c]:
                run += 1
                if run == 5:
                    score += 3
                elif run > 5:
                    score += 1
            else:
                run = 1
    # Rule 2: 2x2 blocks
    for r in range(size - 1):
        for c in range(size - 1):
            v = m[r][c]
            if m[r][c + 1] == v and m[r + 1][c] == v and m[r + 1][c + 1] == v:
                score += 3
    # Rule 4: dark ratio
    dark = sum(1 for r in range(size) for c in range(size) if m[r][c])
    pct = (dark * 100) // (size * size)
    score += (abs(pct - 50) // 5) * 10
    return score


def generate_qr_matrix(text):
    payload = text.encode("utf-8")
    chosen_version = None
    for v in range(1, 11):
        total_data_cw = VERSION_SPECS_M[v][0]
        cc_bits = 8 if v <= 9 else 16
        needed_bits = 4 + cc_bits + len(payload) * 8
        if needed_bits <= total_data_cw * 8:
            chosen_version = v
            break
    if chosen_version is None:
        raise ValueError("Text too long for QR versions 1-10")

    total_data_cw, ec_per_blk, blocks_spec, _ = VERSION_SPECS_M[chosen_version]
    data_cw = encode_data_bits(payload, chosen_version, total_data_cw)
    final_cw = interleave_codewords(data_cw, ec_per_blk, blocks_spec)

    base_matrix, reserved, size = make_matrix(chosen_version)
    best_matrix = None
    best_score = 10**9
    for mask_id in range(8):
        cand = place_data_and_mask(base_matrix, reserved, size, final_cw, chosen_version, mask_id)
        sc = penalty_score(cand, size)
        if sc < best_score:
            best_score = sc
            best_matrix = cand
    return best_matrix, size


def qr_to_svg(text, quiet=4):
    matrix, size = generate_qr_matrix(text)
    full = size + quiet * 2
    paths = []
    for r in range(size):
        for c in range(size):
            if matrix[r][c]:
                paths.append(f"M{c + quiet},{r + quiet}h1v1h-1z")
    d = "".join(paths)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {full} {full}" '
        f'width="240" height="240" shape-rendering="crispEdges" role="img" aria-label="UPI Payment QR Code">'
        f'<rect width="{full}" height="{full}" fill="#FFFFFF"/>'
        f'<path d="{d}" fill="#143326"/>'
        f"</svg>"
    )
