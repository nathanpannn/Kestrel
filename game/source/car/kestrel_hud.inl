// Lightweight presentation for the single occupied Kestrel. F3 keeps the full diagnostics.
static bool hidden = false;
if (Input::GetKeyDownUnblocked(KeyCode::F6)) hidden = !hidden;
if (hidden && !kestrel::session.open) return;
auto* canvas = ImGui::GetForegroundDrawList();
ImFont* font = ImGui::GetFont();
const float s = std::min(region_width / 1280.f, region_height / 720.f);
const float W = region_width / s;
const float H = region_height / s;
const auto pt = [&](float x, float y){ return ImVec2(region_left + x*s, anchor_bottom + (y-H)*s); };
const ImU32 milk = IM_COL32(250,251,255,255), dim = IM_COL32(208,215,225,255);
const ImU32 orange = IM_COL32(255,104,53,255), yellow = IM_COL32(255,189,82,255);
const ImU32 dark = IM_COL32(7,12,22,193), clear = IM_COL32(7,12,22,0);
const auto label = [&](float x, float y, float size, ImU32 ink, const char* str, bool centered = false)
{
    if (centered) x -= .5f*font->CalcTextSizeA(size*s, FLT_MAX, 0.f, str).x/s;
    canvas->AddText(font,size*s,pt(x+1,y+1.5f),IM_COL32(0,0,0,210),str);
    canvas->AddText(font,size*s,pt(x,y),ink,str);
};
const auto slash = [&](float x, float y, float w, float h, ImU32 ink)
{
    canvas->AddQuadFilled(pt(x,y+h),pt(x+.32f*h,y),pt(x+.32f*h+w,y),pt(x+w,y+h),ink);
};
char text[160];
auto& garage=kestrel::session;
#include "kestrel_menu.inl"
const bool quality = ConsoleRegistry::Get().GetAs<float>("r.resolution_scale") >= .99f;
snprintf(text,sizeof(text),"F5   %s     %.0f FPS",quality ? "Quality" : "Performance",ImGui::GetIO().Framerate);
label(W-118,25,15,dim,text,true);
canvas->AddRectFilledMultiColor(pt(0,0),pt(374,113),dark,clear,clear,IM_COL32(7,12,22,0));
slash(28,25,6,18,orange);
slash(37,25,6,18,milk);
label(58,23,20,milk,kestrel::models[garage.mounted].name);
label(192,25,17,dim,garage.track ? kestrel::courses[garage.track].name : car::ground::mode_names[int(g.mode)]);
snprintf(text,sizeof(text),"%s    /    %s    /    %.1f L",car::ground::weather_names[int(g.weather.target)],
    wheel.patch.type==car::ground::Surface::asphalt && wheel.patch.wet>.15f ? "Wet" : car::ground::surface_names[int(wheel.patch.type)],g.fuel);
label(28,54,15,dim,text);
if (g.mode == car::ground::Mode::timed)
{
    snprintf(text,sizeof(text),"%s    %06.3f s     %u / 5",g.finish?"FINISH":g.start?"TIME":"START",g.elapsed(),g.gates);
    label(28,79,19,g.finish?yellow:milk,text);
}
if (g.mode == car::ground::Mode::crash || g.damage.impacts)
{
    snprintf(text,sizeof(text),"%.1f kJ    /    Chassis %.0f%%    /    Engine %.0f%%",g.damage.total_j*.001f,
        100*(1-g.damage.chassis),100*(1-g.damage.engine_bay));
    label(28,105,16,yellow,text);
}
float warning_y=H-117;
const auto warn = [&](const char* message)
{
    label(28,warning_y,18,yellow,message);
    warning_y-=25;
};
if (!sim->get_engine_running()) warn("Engine stopped    I to restart");
if (g.damage.fire_risk>.15f) warn("Fuel hazard    Stop engine");
if (g.coolant>108) warn("Overheating");
if (g.fuel<4.f) warn("Low fuel");
if (wheel.lift>.4f) warn("Aquaplaning");
for (int i=0;i<4;i++) if (g.damage.punctured[i])
{
    snprintf(text,sizeof(text),"Puncture    %s",i==0?"FL":i==1?"FR":i==2?"RL":"RR");
    warn(text);
}
if (speed_kmh<3.f)
{
    canvas->AddRectFilledMultiColor(pt(0,H-78),pt(764,H),clear,clear,clear,dark);
    label(28,H-43,15,milk,garage.track ? "WASD / Arrows   Drive      F2   Garage      Y   Weather      T   Time      V   View      R   Reset      F6   HUD" :
        "WASD / Arrows   Drive      F2   Garage      G   Mode      Y   Weather      T   Time      V   View      R   Reset      F6   HUD");
}
const float cx=W-126, cy=H-108;
const float rpmFrac=std::clamp(engine_rpm/redline_rpm,0.f,1.f);
canvas->AddCircleFilled(pt(cx,cy),86*s,IM_COL32(5,10,19,148),96);
for (int i=0;i<60;++i)
{
    auto radial=[&](float t,float r)
    {
        const float a=(.79f+1.42f*t)*pi;
        return pt(cx+std::cos(a)*r,cy+std::sin(a)*r);
    };
    const float r=i%5==0?76.f:80.f;
    const float a=i/60.f,b=(i+.75f)/60.f;
    ImU32 ink = i<rpmFrac*60 ? (i>=51?orange:milk) : (i>=51?IM_COL32(252,86,50,164):IM_COL32(190,202,220,104));
    canvas->AddQuadFilled(radial(a,r),radial(a,86),radial(b,86),radial(b,r),ink);
}
snprintf(text,sizeof(text),"%.0f",speed_kmh);
label(cx,cy-45,57,milk,text,true);
label(cx,cy+14,13,dim,"KM/H",true);
slash(cx-24,cy+39,40,28,is_shifting?yellow:orange);
label(cx,cy+41,21,milk,gear_str,true);
if (handbrake>.05f) label(cx,cy-114,16,yellow,"HANDBRAKE",true);
else if (sim->is_abs_active_any()) label(cx,cy-114,16,yellow,"ABS",true);
else if (sim->is_tc_active()) label(cx,cy-114,16,yellow,"TC",true);
