#pragma once
#include <atomic>
#include <cstdint>
namespace spartan::kestrel
{
    inline std::atomic<std::uint64_t> limiter_wake{0};
}
