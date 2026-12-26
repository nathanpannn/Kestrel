// Lightweight presentation for the single occupied Kestrel. F3 keeps the full diagnostics.
static bool hidden = false;
auto& garage=kestrel::session;
if(!garage.warming&&!garage.settings&&!kestrel::graphics::editing){
    if(Input::GetKeyDownUnblocked(KeyCode::Z))garage.stable=!garage.stable;
    if(garage.open){
        if(Input::GetKeyDownUnblocked(KeyCode::Q)){garage.next_view();kestrel::graphics::cut();}
        if(Input::GetKeyDownUnblocked(KeyCode::L)){garage.reference();kestrel::graphics::cut();}
        if(Input::GetKeyDownUnblocked(KeyCode::F6))garage.clean=!garage.clean;
        else if(garage.clean && ImGui::IsMouseClicked(ImGuiMouseButton_Left))garage.clean=false;
    }else{
        if(Input::GetKeyDownUnblocked(KeyCode::Q)){garage.high=!garage.high;kestrel::graphics::cut();}
        if(Input::GetKeyDownUnblocked(KeyCode::F6))hidden=!hidden;
    }
}
if(!garage.warming&&(garage.open ? garage.clean && !garage.settings : hidden))return;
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
if(garage.warming){
    canvas->AddRectFilled(pt(0,0),pt(W,H),IM_COL32(9,14,21,255));
    label(W*.5f,H*.5f-38,30,milk,kestrel::courses[garage.track].name,true);
    label(W*.5f,H*.5f+10,17,orange,garage.road_ready?"Preparing the scene":"Loading circuit",true);
    label(W*.5f,H*.5f+48,15,dim,"F2    Garage",true);
    return;
}
const auto cup_board=[&](float x,float y){
    canvas->AddRectFilled(pt(x,y),pt(x+578,y+182),IM_COL32(10,18,30,243),7*s);
    auto row=[&](int n,ImU32 color,const char* car,const char* best,const char* goal,const char* gap,const char* award){
        const float top=y+11+n*28;
        label(x+14,top,15,color,car);label(x+168,top,15,color,best);label(x+277,top,15,color,goal);
        label(x+386,top,15,color,gap);label(x+489,top,15,color,award);
    };
    row(0,dim,"CUP  /  CAR","BEST LAP","TARGET","GAP","MEDAL");
    for(int j=0;j<kestrel::model_count;j++){
        const auto& v=garage.setups[garage.course][j];
        const int best=garage.millis(v.cup),goal=garage.cup_ms(garage.course,j);
        const bool focus=j==garage.model;
        if(focus)canvas->AddRect(pt(x+5,y+34+j*28),pt(x+573,y+61+j*28),orange,3*s);
        char lap[24]="-",target[24],gap[24]="-";
        const auto clock=[](char* buf,int t){snprintf(buf,24,"%d:%02d.%03d",t/60000,(t/1000)%60,t%1000);};
        clock(target,goal);
        if(best){clock(lap,best);snprintf(gap,sizeof(gap),"%+.3f",(best-goal)*.001);}
        row(j+1,focus?yellow:milk,kestrel::models[j].name,lap,target,gap,
            best&&best<=goal?"Won":v.medal?"Prior":best?"Open":"No lap");
    }
    const int rules=garage.cup_rules(garage.model);
    char info[160];
    if(rules>=0)snprintf(info,sizeof(info),"Best    %s    /    %s    /    ABS %s    TC %s    ESC %s",
        rules&1?"Arcade":"Simulation",rules&2?"Manual":"Auto",rules&4?"on":"off",rules&8?"on":"off",rules&16?"on":"off");
    else snprintf(info,sizeof(info),"%s",garage.selected().cup?"Earlier Cup lap    /    Setup unavailable":"Selected car    /    No Cup lap yet");
    label(x+14,y+154,15,dim,info);
};
if(!garage.open){
    // Keep the lap time readable over pale skies and the grandstand canopy.
    canvas->AddRectFilledMultiColor(pt(0,0),pt(384,115),dark,clear,clear,IM_COL32(7,12,22,164));
    canvas->AddRectFilledMultiColor(pt(0,115),pt(384,170),IM_COL32(7,12,22,164),clear,clear,clear);
    canvas->AddRectFilledMultiColor(pt(W-252,0),pt(W,66),clear,dark,clear,clear);
}
if(garage.contrast&&!garage.open&&!garage.playback)canvas->AddRectFilled(pt(15,14),pt(408,157),IM_COL32(0,0,0,255),5*s);
#include "kestrel_menu.inl"
if(garage.session_only)label(W*.5f,H-33,17,yellow,"SESSION ONLY",true);
if(garage.changing_grip()){
    canvas->AddRectFilled(pt(W*.5f-246,66),pt(W*.5f+246,131),dark,5*s);
    if(garage.invalid)snprintf(text,sizeof(text),"Run invalid   /   %s",garage.invalid);
    else if(garage.laps==3)snprintf(text,sizeof(text),"Finish    %.2f s     Clean bonus    %s",garage.total,garage.clean_run?"+1":"0");
    else snprintf(text,sizeof(text),"Lap %d / 3     %s     %.2f s",garage.laps+1,garage.laps==0?"Dry":garage.laps==1?"Rain":"Drying",garage.total+garage.elapsed);
    label(W*.5f,76,19,milk,text,true);
    label(W*.5f,104,15,orange,"R    Restart event        F2    Garage",true);
}else if(garage.drill>=0){
    canvas->AddRectFilled(pt(W*.5f-254,62),pt(W*.5f+254,131),dark,5*s);
    std::snprintf(text,sizeof(text),"PRACTICE    /    S%d    %s    %.2f s",garage.drill+1,
        garage.drill_done?"Finish":garage.drill_running?"Time":"Rolling start",garage.drill_time);
    label(W*.5f,73,18,yellow,text,true);
    if(garage.has_reference&&garage.drill_done)
        std::snprintf(text,sizeof(text),"%+.2f s vs best      R   Retry      Backspace   Return to Cup",
            garage.drill_time-garage.prior[garage.drill]);
    else std::snprintf(text,sizeof(text),"R   Retry      Backspace   Return to Cup");
    label(W*.5f,101,16,milk,text,true);
}else if(garage.invalid){
    std::snprintf(text,sizeof(text),"PRACTICE    %s",garage.invalid);
    label(W*.5f,73,18,yellow,text,true);
}else if(garage.notice_time>0){
    if(garage.result)canvas->AddRectFilled(pt(W*.5f-290,62),pt(W*.5f+290,212),dark,6*s);
    label(W*.5f,73,18,milk,garage.notice,true);
    if(garage.result){
        cup_board(W*.5f-289,220);
        std::snprintf(text,sizeof(text),"R   Retry      Enter   %s %s      F2   Garage",
            garage.medals()==kestrel::course_count?"Improve":"Next",kestrel::courses[garage.next_cup()].name);
        label(W*.5f,100,16,orange,text,true);
        for(int sector=0;sector<3;sector++){
            const float dx=W*.5f+172*(sector-1);
            const auto ink=sector==garage.worst?yellow:milk;
            if(garage.has_reference)
                std::snprintf(text,sizeof(text),"S%d   %.2f  /  %.2f",sector+1,garage.sectors[sector],garage.prior[sector]);
            else std::snprintf(text,sizeof(text),"S%d   %.2f s",sector+1,garage.sectors[sector]);
            label(dx,128,16,ink,text,true);
            canvas->AddLine(pt(dx-82,152),pt(dx+82,152),ink,3*s);
        }
        if(garage.has_reference)
            std::snprintf(text,sizeof(text),"Largest delta    S%d    %+.2f s vs prior best",garage.worst+1,
                garage.sectors[garage.worst]-garage.prior[garage.worst]);
        else std::snprintf(text,sizeof(text),"First reference    /    Longest sector    S%d",garage.worst+1);
        label(W*.5f,159,15,dim,text,true);
        const char* practice=garage.practice_available()?"Tab   Practise highlighted sector     ":"";
        std::snprintf(text,sizeof(text),"%sP   Replay%s",practice,garage.clip_failed?"    Clip unsaved":"");
        label(W*.5f,184,16,yellow,text,true);
    }
}else if(garage.missing)label(W*.5f,73,15,yellow,"Ghost unavailable. Set a new best.",true);
snprintf(text,sizeof(text),"F5   %s %d%%    %.0f FPS",kestrel::graphics::names[kestrel::graphics::current.preset],
    kestrel::graphics::effective_scale,ImGui::GetIO().Framerate);
label(W-118,25,15,dim,text,true);
slash(28,25,6,18,orange);
slash(37,25,6,18,milk);
label(58,23,20,milk,kestrel::models[garage.mounted].name);
snprintf(text,sizeof(text),"%s   /   %s",garage.forecast?"Changing grip":kestrel::events[garage.event],kestrel::courses[garage.track].name);
label(192,25,17,dim,text);
if(!garage.forecast&&garage.event==3&&garage.drill<0&&!garage.running){
    label(28,78,15,orange,"PRECISION     Clean lap + two marked exits");
    snprintf(text,sizeof(text),"PACE     Beat %.2f s",garage.pace_target());
    label(28,102,15,yellow,text);
    if(garage.active().cup>0){
        snprintf(text,sizeof(text),"CUP BEST     %.2f s",garage.active().cup);
        label(28,128,15,milk,text);
    }
}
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
if (!sim->get_engine_running()) warn(sim->get_manual_transmission()?
    "Hold Left Shift and tap I to restart. Add throttle and release Shift." : "Engine stopped    I to restart");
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
    label(28,H-43,15,milk,garage.track ? "WASD   Drive     Space + turn   Drift     F2   Garage     V   View     Q   Height     R   Reset     F8   Telemetry" :
        "WASD   Drive     Space + turn   Drift     F2   Garage     G   Mode     V   View     Q   Height     R   Reset     F8   Telemetry");
}
const float cx=W-126, cy=H-108;
const float rpmFrac=std::clamp(engine_rpm/redline_rpm,0.f,1.f);
canvas->AddCircleFilled(pt(cx,cy),86*s,IM_COL32(5,10,19,137),96);
canvas->AddCircle(pt(cx,cy),90*s,IM_COL32(201,222,248,67),96,1.25f*s);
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
label(cx,cy+14,13,dim,"K M / H",true);
slash(cx-24,cy+39,40,28,is_shifting?yellow:orange);
label(cx,cy+41,21,milk,gear_str,true);
if(Input::GetKeyDownUnblocked(KeyCode::F8)){
    garage.active().telemetry=!garage.active().telemetry;
    garage.save();
}
if(garage.active().telemetry)
{
    float peak=0,brake_heat=0;
    for(int i=0;i<4;++i){
        peak=std::max(peak,std::abs(sim->get_wheel_slip_angle(i)));
        brake_heat=std::max(brake_heat,sim->get_wheel_brake_temp(i));
    }
    const float remaining=std::clamp(1.f-peak/.30f,0.f,1.f);
    canvas->AddRectFilled(pt(24,161),pt(255,252),dark,5*s);
    snprintf(text,sizeof(text),"SLIP   %.1f deg      %+.2f G",peak*57.2958f,sim->get_lateral_accel()/9.81f);
    label(36,174,16,milk,text);
    snprintf(text,sizeof(text),"BRAKES   %.0f C      GRIP  %.0f%%",brake_heat,remaining*100);
    label(36,201,15,dim,text);
    canvas->AddRectFilled(pt(36,231),pt(242,237),IM_COL32(115,125,135,110));
    canvas->AddRectFilled(pt(36,231),pt(36+206*remaining,237),remaining<.25f?yellow:orange);
}
if(g.drifting){
    snprintf(text,sizeof(text),"DRIFT    %.0f deg",std::abs(g.slip_degrees));
    label(cx,cy-114,19,orange,text,true);
}
else if (handbrake>.05f) label(cx,cy-114,16,yellow,"HANDBRAKE",true);
else if (sim->is_abs_active_any()) label(cx,cy-114,16,yellow,"ABS",true);
else if (sim->is_tc_active()) label(cx,cy-114,16,yellow,"TC",true);
