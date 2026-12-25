#pragma once
#include <array>
#include <cstdint>
#include <vector>

namespace car
{
    // A small deterministic physics channel alongside Drive Replay poses.
    // Values are read before integration, so an impact belongs to the first
    // step that consumes it. No interpolated transforms enter comparisons.
    struct DriveStep
    {
        uint32_t index=0;
        std::array<float,44> data{};
        bool operator==(const DriveStep&) const = default;
        static int64_t first_difference(const std::vector<DriveStep>& a,const std::vector<DriveStep>& b)
        {
            size_t i=0;
            for (;i<a.size() && i<b.size();++i) if (a[i]!=b[i]) return a[i].index;
            return i<a.size() ? a[i].index : i<b.size() ? b[i].index : int64_t(-1);
        }
    };
}
