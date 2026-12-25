#include "pch.h"
// The prebuilt Assimp/OpenXR archives use six newer vectorised STL entry
// points. MSVC 19.43 still lacks the first-of lookup used by Assimp.
// Limit the other five scalar fallbacks to 19.40 to avoid duplicate symbols.
// ABI reference: microsoft/STL stl/src/vector_algorithms.cpp
#if defined(_M_X64) && (_MSC_VER == 1940 || _MSC_VER == 1943)
#include <algorithm>
#include <cstring>
extern "C"
{
    size_t __stdcall __std_find_first_of_trivial_pos_1(const char* h, size_t n, const char* set, size_t m) noexcept
    {
        for (size_t i = 0; i < n; ++i) if (std::memchr(set,h[i],m)) return i;
        return SIZE_MAX;
    }
#if _MSC_VER == 1940
    size_t __stdcall __std_find_last_of_trivial_pos_1(const char* h, size_t n, const char* set, size_t m) noexcept
    {
        while (n) if (std::memchr(set,h[--n],m)) return n;
        return SIZE_MAX;
    }
    size_t __stdcall __std_mismatch_2(const uint16_t* a, const uint16_t* b, size_t n) noexcept
    {
        size_t i=0;
        while (i<n && a[i]==b[i]) ++i;
        return i;
    }
    unsigned char* __stdcall __std_remove_1(unsigned char* a, unsigned char* end, unsigned char needle) noexcept
    {
        auto out = a;
        while (a!=end) { if (*a!=needle) *out++=*a; ++a; }
        return out;
    }
    const char* __stdcall __std_search_1(const char* a, const char* end, const char* needle, size_t n) noexcept
    {
        if (!n) return a;
        for (; size_t(end-a)>=n; ++a) if (!std::memcmp(a,needle,n)) return a;
        return end;
    }
    const char* __stdcall __std_find_end_1(const char* a, const char* end, const char* needle, size_t n) noexcept
    {
        if (!n) return end;
        for (auto p=end; size_t(p-a)>=n; --p) if (!std::memcmp(p-n,needle,n)) return p-n;
        return end;
    }
#endif
}
#endif
