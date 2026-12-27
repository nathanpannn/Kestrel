// Draw from the same sampled route used for track construction and lap gates.
const auto outline=[&](int i,float cx,float cy,float w,float h,ImU32 col,bool driving)
{
    const auto& r=garage.routes[i];
    if(r.points.empty())return;
    const float dx=r.x1-r.x0,dz=r.z1-r.z0;
    const bool rotate=!driving && dz>dx;
    const float scale=std::min(w/std::max(.1f,rotate?dz:dx),h/std::max(.1f,rotate?dx:dz));
    const auto xy=[&](float x,float z)
    {
        x=(x-.5f*(r.x0+r.x1))*scale;
        z=(z-.5f*(r.z0+r.z1))*scale;
        return pt(cx+(rotate?z:x),cy+(rotate?x:-z));
    };
    auto last=xy(r.points.back().x,r.points.back().z);
    for(auto p:r.points)
    {
        auto a=xy(p.x,p.z);
        canvas->AddLine(last,a,col,(driving?2.6f:2.f)*s);
        last=a;
    }
    if(driving)
    {
        if(garage.event==3){
            for(float gate:kestrel::gates[i]){
                const auto p=r.points[size_t(gate*r.points.size()/r.length)%r.points.size()];
                canvas->AddCircleFilled(xy(p.x,p.z),3*s,yellow);
            }
        }
        const auto carPos=physics->GetEntity()->GetPosition();
        const auto a=xy(carPos.x,carPos.z);
        canvas->AddCircleFilled(a,6*s,IM_COL32(0,0,0,230));
        canvas->AddCircleFilled(a,4.5f*s,orange);
    }
    else canvas->AddCircleFilled(xy(0,0),3.4f*s,orange);
};
if(garage.open)
{
    const ImU32 base=IM_COL32(9,14,21,255),fade=IM_COL32(9,14,21,0),muted=IM_COL32(166,179,192,255);
    const ImU32 line=IM_COL32(189,210,221,58), panel=IM_COL32(22,30,41,223);
    const auto key=[](KeyCode k){return Input::GetKeyDownUnblocked(k);};
    const auto mouse=ImGui::GetIO().MousePos;
    const bool click=ImGui::IsMouseClicked(ImGuiMouseButton_Left) || key(KeyCode::Click_Left);
    const auto hover=[&](float x,float y,float w,float h){
        const auto a=pt(x,y),b=pt(x+w,y+h);
        return mouse.x>=a.x && mouse.x<b.x && mouse.y>=a.y && mouse.y<b.y;
    };
    const auto arrow=[&](float x,float y,float direction,ImU32 color){
        canvas->AddLine(pt(x-direction*3,y-6),pt(x+direction*3,y),color,2.3f*s);
        canvas->AddLine(pt(x+direction*3,y),pt(x-direction*3,y+6),color,2.3f*s);
    };
    const float left=52, y=H*.39f-130;
    const auto shade=IM_COL32(9,14,21,237);
    canvas->AddRectFilledMultiColor(pt(0,0),pt(W*.25f,H),base,shade,shade,base);
    canvas->AddRectFilledMultiColor(pt(W*.25f,0),pt(W*.57f,H),shade,fade,fade,shade);
    canvas->AddRectFilledMultiColor(pt(0,H-277),pt(W,H-170),fade,fade,shade,shade);
    canvas->AddRectFilledMultiColor(pt(0,H-170),pt(W,H),shade,shade,base,base);
    canvas->AddRectFilledMultiColor(pt(0,0),pt(W,125),dark,dark,fade,fade);
    for(int j=0;j<3;j++)slash(left+j*12.f,40,8,22,j==0?orange:milk);
    label(left+53,38,23,milk,"K E S T R E L");
    label(left+223,42,16,muted,"/    MOTORSPORT");
    if(garage.session_only)label(W*.5f,H-25,17,yellow,"SESSION ONLY",true);
    #include "kestrel_graphics_menu.inl"
    if(garage.settings)
    {
        auto& cfg=garage.selected();
        canvas->AddRectFilled(pt(0,0),pt(W,H),IM_COL32(4,9,16,207));
        const float px=W*.5f-400,py=H*.5f-290;
        canvas->AddRectFilled(pt(px,py),pt(px+800,py+580),IM_COL32(15,22,31,252),11*s);
        slash(px+33,py+31,9,24,orange);
        label(px+61,py+28,24,milk,"DRIVE SETUP");
        snprintf(text,sizeof(text),"%s    /    %s",kestrel::models[garage.model].name,kestrel::courses[garage.course].name);
        label(px+34,py+66,17,dim,text);
        const auto item=[&](int i,const char* title,const char* value){
            const float x=px+34+(i%2)*374.f,top=py+106+(i/2)*60.f;
            const bool over=hover(x,top,358,50);
            canvas->AddRectFilled(pt(x,top),pt(x+358,top+50),over?IM_COL32(47,58,70,255):IM_COL32(29,39,51,255),5*s);
            label(x+14,top+16,16,dim,title);
            label(x+262,top+15,17,orange,value,true);
            arrow(x+337,top+25,1,milk);
            return click&&over;
        };
        static bool calibrate=false;
        if(key(KeyCode::C)||click&&hover(px+504,py+23,265,50))calibrate=!calibrate;
        label(px+532,py+34,16,orange,calibrate?"C   Back to setup":"C   Calibrate controls");
        if(calibrate){
            const auto adjust=[&](int i,const char* name,float& v,float lo,float hi,float step){
                std::snprintf(text,sizeof(text),"%.2f",v);
                if(item(i,name,text))v=v+step>hi+.001f?lo:std::min(hi,v+step);
            };
            adjust(0,"Stick dead zone",garage.dead,0,.4f,.02f);
            adjust(1,"Stick sensitivity",garage.sensitivity,.5f,2,.1f);
            adjust(2,"Trigger start",garage.trigger,0,.4f,.01f);
            adjust(3,"Trigger full",garage.full,.5f,1,.05f);
            adjust(4,"Keyboard lock",garage.keyboard,.4f,1,.1f);
            if(item(5,"Timing contrast",garage.contrast?"High":"Normal"))garage.contrast=!garage.contrast;
            const float axes[]={Input::GetGamepadThumbStickLeftRaw().x,Input::GetGamepadTriggerRight(),Input::GetGamepadTriggerLeft()};
            const char* names[]={"Stick","Gas","Brake"};
            for(int i=0;i<3;i++){
                const float y=py+328+i*43.f;
                label(px+34,y,16,dim,names[i]);
                canvas->AddRectFilled(pt(px+130,y),pt(px+720,y+16),dark);
                canvas->AddRectFilled(pt(px+130,y),pt(px+130+590*(i?axes[i]:.5f+.5f*axes[i]),y+16),orange);
            }
            if(key(KeyCode::Tab)||key(KeyCode::Enter)){calibrate=false;garage.settings=false;garage.save();}
            return;
        }
        if(item(0,"Handling",cfg.arcade?"Arcade":"Simulation"))cfg.arcade=!cfg.arcade;
        if(item(1,"Transmission",cfg.manual?"Manual":"Automatic"))cfg.manual=!cfg.manual;
        if(item(2,"Anti-lock brakes",cfg.abs_on?"On":"Off"))cfg.abs_on=!cfg.abs_on;
        if(item(3,"Traction control",cfg.tc?"On":"Off"))cfg.tc=!cfg.tc;
        if(item(4,"Stability",cfg.stability?"On":"Off"))cfg.stability=!cfg.stability;
        if(item(5,"Telemetry",cfg.telemetry?"On":"Off"))cfg.telemetry=!cfg.telemetry;
        if(item(6,"Pace rival",!cfg.ghost?"Off":cfg.faster?"2% faster":"Best lap")){
            if(!cfg.ghost){cfg.ghost=true;cfg.faster=false;}
            else if(cfg.faster){cfg.ghost=false;cfg.faster=false;}
            else cfg.faster=true;
        }
        const char* events[]={"Free drive","Time trial","Crash test","Cup"};
        if(item(7,"Event",events[garage.event])){
            garage.event=(garage.event+1)%4;
            if(garage.event==2&&garage.course!=0)garage.event=3;
        }
        const char* paints[]={"Factory","Cobalt","Saffron","Pearl","Emerald","Violet"};
        const char* finishes[]={"Factory","Graphite","Bronze"};
        if(item(8,"Body paint",paints[cfg.paint]))cfg.paint=(cfg.paint+1)%(garage.unlocked()?6:5);
        const ImU32 samples[]={IM_COL32(253,106,39,255),IM_COL32(38,106,225,255),IM_COL32(255,184,29,255),
            IM_COL32(238,240,245,255),IM_COL32(32,156,115,255),IM_COL32(137,59,199,255)};
        canvas->AddCircleFilled(pt(px+218,py+371),8*s,samples[cfg.paint],24);
        if(item(9,"Wheel finish",finishes[cfg.rims]))cfg.rims=(cfg.rims+1)%3;
        label(px+34,py+423,16,dim,cfg.arcade?"Auto braking in bends. Hold A/D and tap Space over 40 km/h. Release A/D to straighten.":"Simulation leaves corner speed to you. Use the handbrake and countersteer.");
        if(cfg.manual)label(px+34,py+448,16,yellow,"Manual gearbox     Shift   Clutch       Page Up / Down   Change gear");
        else label(px+34,py+448,16,dim,garage.course==0?"Try Crash test on Alpine Ring or set target laps in the Cup.":"Crash test is available on Alpine Ring. Cup progress is saved for each car.");
        snprintf(text,sizeof(text),"CUP   %d / %d    Target %.3f s    %s",garage.medals(),kestrel::course_count,garage.cup_ms(garage.course,garage.model)*.001,garage.earns(garage.course,garage.model,cfg.cup)?"WON":cfg.medal?"PRIOR":"");
        if(cfg.cup>0)snprintf(text,sizeof(text),"CUP   %d / %d    Target %.3f s    Cup best %.3f s",garage.medals(),kestrel::course_count,garage.cup_ms(garage.course,garage.model)*.001,cfg.cup);
        label(px+34,py+495,18,milk,text);
        if(garage.event==3){
            snprintf(text,sizeof(text),"Precision %s    Pace %.2f s %s    %s",cfg.precision?"won":"open",garage.pace_target(),cfg.pace?"won":"open",
                garage.unlocked()?"Violet unlocked":"Win both to unlock Violet");
            label(px+34,py+470,14,dim,text);
        }else if(cfg.legacy>0){
            snprintf(text,sizeof(text),"Legacy best %.2f s    /    %d practice runs",cfg.legacy,cfg.practice);
            label(px+34,py+470,14,dim,text);
        }
        if(cfg.overall>0)snprintf(text,sizeof(text),"%d laps      Overall %.2f s      Last %.2f s",cfg.laps,cfg.overall,cfg.last);
        else snprintf(text,sizeof(text),"Set a lap time to unlock your ghost.");
        label(px+34,py+527,16,dim,text);
        const float done=px+560;
        canvas->AddRectFilled(pt(done,py+492),pt(done+204,py+548),orange,5*s);
        label(done+102,py+509,17,base,"SAVE    /    TAB",true);
        if((click&&hover(done,py+492,204,56))||key(KeyCode::Tab)||key(KeyCode::Enter)||key(KeyCode::Backspace)){
            garage.settings=false;garage.save();
        }
        return;
    }
    const float setupX=W-left-278;
    const bool onSetup=hover(setupX,32,278,48);
    canvas->AddRectFilled(pt(setupX,32),pt(setupX+278,80),onSetup?IM_COL32(48,56,67,255):panel,5*s);
    canvas->AddRect(pt(setupX,32),pt(setupX+278,80),onSetup?orange:line,5*s);
    label(setupX+19,47,16,milk,"SETUP     /     TAB");
    label(setupX+211,47,16,orange,garage.selected().arcade?"Arcade":"Simulation",true);
    if((click&&onSetup)||key(KeyCode::Tab)){garage.settings=true;return;}
    const int priorModel=garage.model,priorCourse=garage.course;
    int change=int(key(KeyCode::D)||key(KeyCode::Arrow_Right))-int(key(KeyCode::A)||key(KeyCode::Arrow_Left));
    for(int j=0;j<2;j++)
    {
        const float x=left+220+j*53.f;
        const bool over=hover(x,y-10,44,39);
        if(over && click)change=j?1:-1;
        canvas->AddRectFilled(pt(x,y-10),pt(x+44,y+29),over?orange:panel,4*s);
        canvas->AddRect(pt(x,y-10),pt(x+44,y+29),line,4*s);
        arrow(x+22,y+9,j?1.f:-1.f,milk);
    }
    garage.model=(garage.model+change+kestrel::model_count)%kestrel::model_count;
    garage.course=(garage.course+kestrel::course_count+int(key(KeyCode::Arrow_Down)||key(KeyCode::S))-int(key(KeyCode::Arrow_Up)||key(KeyCode::W)))%kestrel::course_count;
    const auto& model=kestrel::models[garage.model];
    snprintf(text,sizeof(text),"GARAGE     /     0%d    OF    04",garage.model+1);
    label(left,y,15,orange,text);
    label(left-2,y+44,55,milk,model.name);
    constexpr int power[]={172,216,199,80};
    snprintf(text,sizeof(text),"%s     /     %d kW     /     RWD",model.type,power[garage.model]);
    label(left,y+112,16,dim,text);
    canvas->AddLine(pt(left,y+152),pt(left+320,y+152),line,1.4f*s);
    label(left,y+175,14,muted,"PEAK TORQUE");
    label(left+168,y+175,14,muted,"MASS");
    snprintf(text,sizeof(text),"%d Nm",model.torque); label(left,y+198,28,milk,text);
    snprintf(text,sizeof(text),"%d kg",model.kg); label(left+168,y+198,28,milk,text);
    for(int j=0;j<kestrel::model_count;j++)
    {
        const float x=left+50.f*j;
        canvas->AddRectFilled(pt(x,y+258),pt(x+41,y+261),j==garage.model?orange:line);
        if(click && hover(x,y+243,46,30))garage.model=j;
    }
    if(!garage.bad_clip.empty()){
        const bool same=garage.bad_clip==garage.clip_path(garage.course,garage.model,false)||
                        garage.bad_clip==garage.clip_path(garage.course,garage.model,true);
        if(!same){garage.bad_clip.clear();garage.error=nullptr;}
        else if(key(KeyCode::U)){
            if(!garage.discard_confirm){
                garage.discard_confirm=true;
                garage.error="U again to discard this replay. Backspace cancels.";
            }else{
                std::error_code ec;
                std::filesystem::remove(garage.bad_clip,ec);
                garage.error=ec?"Unable to remove the recording.":nullptr;
                garage.bad_clip.clear();
            }
        }else if(key(KeyCode::Backspace)){garage.bad_clip.clear();garage.error=nullptr;}
    }
    if(garage.error)label(left,y+280,16,yellow,garage.error);
    // Reserve the last cell for the event summary, leaving both rows
    // below the studio car even at 1280 by 720.
    constexpr int columns=(kestrel::course_count+2)/2;
    constexpr float gap=10.f;
    const float span=(W-left*2-gap*(columns-1))/columns;
    const float inset=span<260.f?66.f:88.f;
    label(left,H-254,15,milk,"C I R C U I T S");
    const auto galleryKey=[&](float dx,float w,const char* caption,bool on=false){
        const float x=W-left-dx,ty=H-272;
        const bool over=hover(x,ty,w,33);
        canvas->AddRectFilled(pt(x,ty),pt(x+w,ty+33),over?IM_COL32(52,67,84,244):panel,5*s);
        label(x+w*.5f,ty+9,14,on?orange:milk,caption,true);
        return over&&click;
    };
    const bool latest=galleryKey(832,156,"P   Last replay")||key(KeyCode::P);
    const bool pin=galleryKey(664,153,"O   Pinned replay")||key(KeyCode::O);
    if((latest||pin)&&!kestrel::graphics::editing&&!World::IsLoadingFromFile()){
        if(garage.load_clip(pin)){garage.forecast=false;garage.launch=true;}
        return;
    }
    if(galleryKey(499,104,"Q   Angle")){garage.next_view();kestrel::graphics::cut();}
    if(galleryKey(387,126,"L   Materials",garage.calibration)){garage.reference();kestrel::graphics::cut();}
    if(galleryKey(253,134,garage.stable?"Z   Stable":"Z   Dynamic",garage.stable))garage.stable=!garage.stable;
    if(galleryKey(111,111,"F6   Clean"))garage.clean=true;
    for(int j=0;j<kestrel::course_count;j++)
    {
        const float top=H-229+73.f*(j/columns);
        const float x=left+(span+gap)*(j%columns);
        const bool over=hover(x,top,span,65);
        if(over && click)garage.course=j;
        const bool active=garage.course==j;
        canvas->AddRectFilled(pt(x,top),pt(x+span,top+65),active?IM_COL32(47,45,45,250):over?IM_COL32(42,53,67,250):panel,6*s);
        if(region_width>=1210.f){
            if(auto photo=garage.photos[j].lock();photo && photo->GetRhiSrv()){
                const float start=x+span-108;
                canvas->AddImageRounded(reinterpret_cast<ImTextureID>(photo.get()),pt(start,top+1),pt(x+span-1,top+64),
                    ImVec2(.08f,0),ImVec2(.92f,1),IM_COL32(255,255,255,active||over?212:154),5*s);
                const auto bg=active?IM_COL32(47,45,45,255):over?IM_COL32(42,53,67,255):base;
                canvas->AddRectFilledMultiColor(pt(start,top+1),pt(start+101,top+64),bg,fade,fade,bg);
            }
        }
        canvas->AddRect(pt(x,top),pt(x+span,top+65),active?orange:line,6*s,1.45f*s);
        outline(j,x+.5f*inset,top+32,inset-18,44,active?milk:muted,false);
        label(x+inset,top+10,19,active?milk:dim,kestrel::courses[j].name);
        snprintf(text,sizeof(text),"%s   %.2f km",kestrel::courses[j].type,garage.routes[j].length*.001f);
        const float width=font->CalcTextSizeA(12*s,FLT_MAX,0.f,text).x/s;
        label(x+inset,top+39,12.f*std::min(1.f,(span-inset-7.f)/width),active?orange:dim,text);
    }
    if(garage.course!=priorCourse||garage.model!=priorModel){
        const int nextTrack=garage.course,nextModel=garage.model;
        garage.course=priorCourse;garage.model=priorModel;
        garage.switch_to(nextTrack,nextModel);
        garage.save();
    }
    if(garage.event==3&&!garage.forecast)cup_board(W-left-578,115);
    if(garage.course!=2)garage.forecast=false;
    else if(key(KeyCode::B))garage.forecast=!garage.forecast;
    const float infoX=left+(span+gap)*(columns-1);
    const char* names[]={"FREE DRIVE","TIME TRIAL","CRASH TEST","CUP"};
    label(infoX+10,H-146,15,orange,garage.forecast?"PORT AZURE    /    3 LAPS":names[garage.event]);
    if(garage.event==3)snprintf(text,sizeof(text),"Target %.3f s   /   %d of %d won",garage.target(),garage.medals(),kestrel::course_count);
    else if(garage.event==1&&!garage.course)snprintf(text,sizeof(text),"Timed sprint  /  5 gates");
    else if(garage.event==1)snprintf(text,sizeof(text),"Personal best    /    Benchmark %.0f s",garage.target());
    else if(garage.selected().overall>0)snprintf(text,sizeof(text),"Overall best   %.2f s",garage.selected().overall);
    else snprintf(text,sizeof(text),"Steer + Space to drift");
    const char* summary=garage.forecast?"Dry    /    Rain    /    Drying":text;
    const float summaryWidth=font->CalcTextSizeA(16*s,FLT_MAX,0.f,summary).x/s;
    label(infoX+10,H-122,16.f*std::min(1.f,(span-16.f)/summaryWidth),milk,summary);
    if(garage.course==2)label(infoX+10,H-99,14,orange,garage.forecast?"B   Back to selected event":"B   Try changing grip");
    label(left,H-53,15,dim,"A / D   Car      W / S   Circuit      Tab   Setup      F2   Return to garage");
    const float bx=W-left-268;
    const bool over=hover(bx,H-74,268,54);
    if(!World::IsLoadingFromFile() && ((click && over) || key(KeyCode::Enter))){
        garage.bad_clip.clear();garage.error=nullptr;garage.launch=true;
    }
    canvas->AddRectFilled(pt(bx,H-74),pt(bx+268,H-20),over?IM_COL32(255,143,81,255):orange,5*s);
    const char* caption=garage.launch?"LOADING...":"START DRIVE";
    canvas->AddText(font,19*s,pt(bx+30,H-57),base,caption);
    canvas->AddText(font,14*s,pt(bx+175,H-54),base,"ENTER");
    arrow(bx+241,H-47,1,base);
    return;
}
if(garage.playback){
    canvas->AddRectFilled(pt(0,H-92),pt(W,H),dark);
    const auto& clip=garage.replay;
    snprintf(text,sizeof(text),"REPLAY    /    %s    /    %s    /    %s      %.2f  /  %.2f s      %s    %s",
        kestrel::events[(clip.key/65536)%4],kestrel::courses[garage.track].name,kestrel::models[garage.mounted].name,
        garage.play_time,clip.frames.back().t,garage.paused?"Paused":garage.half?"0.5x":"1x",garage.clip_failed?"Pin failed":garage.pinned?"Pinned":"Enter   Pin");
    label(W*.5f,H-80,18,milk,text,true);
    const float w=W-132;
    canvas->AddLine(pt(66,H-50),pt(W-66,H-50),dim,2*s);
    canvas->AddLine(pt(66,H-50),pt(66+w*garage.play_time/clip.frames.back().t,H-50),orange,4*s);
    for(float t:clip.gates)canvas->AddCircleFilled(pt(66+w*t/clip.frames.back().t,H-50),4*s,milk);
    label(W*.5f,H-34,16,dim,"Space   Pause      J / K   Sectors      H   Speed      V   Camera      R   Replay      Backspace   Drive      F2   Garage",true);
    return;
}
if(garage.track || g.mode==car::ground::Mode::drive)
    {
        canvas->AddCircleFilled(pt(W-112,143),75*s,IM_COL32(5,10,19,124));
        outline(garage.track,W-112,143,104,115,milk,true);
    }
if(garage.drill<0&&(garage.track || (garage.running && g.mode==car::ground::Mode::drive)))
{
    snprintf(text,sizeof(text),"LAP %02d     %02d:%05.2f",garage.laps+1,int(garage.elapsed)/60,std::fmod(garage.elapsed,60.f));
    if(!garage.forecast&&(garage.running||garage.event!=3))label(28,79,18,milk,text);
    if(!garage.forecast&&((garage.event==3&&garage.running) || (garage.event==1&&garage.track))){
        const auto& v=garage.active();
        if(garage.event==3)snprintf(text,sizeof(text),"CUP   %.3f s    %d / 9 won",garage.target(),garage.medals());
        else if(v.best&&v.classification==garage.signature&&v.records.count(v.classification)){
            const auto& ref=v.records.at(v.classification);
            const float d=garage.progress_m;
            const float x[]={0,kestrel::gates[garage.track][0],kestrel::gates[garage.track][1],garage.routes[garage.track].length};
            const float t[]={0,ref.split[0],ref.split[1],ref.best};
            const int i=d<x[1]?0:d<x[2]?1:2;
            const float estimate=t[i]+(t[i+1]-t[i])*(d-x[i])/(x[i+1]-x[i]);
            snprintf(text,sizeof(text),"PB %.3f s    Est. %+.2f s",v.best,garage.elapsed-estimate);
        }else snprintf(text,sizeof(text),"No PB    /    Benchmark %.0f s",garage.target());
        label(28,131,16,orange,text);
    }
    if(!garage.forecast&&garage.running&&garage.active().ghost&&garage.active().best>0&&!garage.missing){
        snprintf(text,sizeof(text),"%s   %.2f s",garage.active().faster?"RIVAL +2%":"RIVAL PB",garage.active().best/(garage.active().faster?1.02f:1.f));
        label(28,155,15,dim,text);
    }
    if(!garage.forecast&&garage.laps && !g.damage.impacts){
        snprintf(text,sizeof(text),"LAST  %.2f s      BEST  %.2f s",garage.last,garage.active().best);
        if(garage.event==3&&garage.active().cup>0)
            snprintf(text,sizeof(text),"LAST  %.3f s      CUP  %.3f s",garage.last,garage.active().cup);
        label(28,105,16,yellow,text);
    }
}
