// Part of the garage foreground layer. The simulation remains in the garage
// while changing the display so a confirm key can never start a lap.
if(!garage.settings)
{
    namespace gfx=kestrel::graphics;
    const float bx=W-left-476;
    const bool over=hover(bx,32,180,48);
    canvas->AddRectFilled(pt(bx,32),pt(bx+180,80),over?IM_COL32(48,56,67,255):panel,5*s);
    canvas->AddRect(pt(bx,32),pt(bx+180,80),over?orange:line,5*s);
    label(bx+90,47,16,milk,"GRAPHICS   /   G",true);
    if(!gfx::editing&&((click&&over)||key(KeyCode::G))){gfx::editing=true;return;}
    if(gfx::editing){
        canvas->AddRectFilled(pt(0,0),pt(W,H),IM_COL32(4,9,16,207));
        const float x=W*.5f-404,y0=H*.5f-320;
        canvas->AddRectFilled(pt(x,y0),pt(x+808,y0+640),IM_COL32(14,22,32,253),10*s);
        slash(x+32,y0+28,9,24,orange);
        label(x+58,y0+26,24,milk,"GRAPHICS");
        label(x+466,y0+30,16,orange,gfx::recovery?"SAFE MODE     /     SESSION ONLY":
            gfx::unsaved?"SESSION ONLY":gfx::raster?"RASTER LIGHTING":"DIRECTX 12",false);
        if(gfx::countdown){
            snprintf(text,sizeof(text),"Keep this display mode?    Reverting in %d s",gfx::countdown);
            label(W*.5f,y0+216,23,milk,text,true);
            for(int i=0;i<2;++i){
                const float px=x+144+270*i;
                canvas->AddRectFilled(pt(px,y0+282),pt(px+250,y0+340),i?panel:orange,5*s);
                label(px+125,y0+302,17,milk,i?"Revert   /   Backspace":"Keep   /   Enter",true);
                if((click&&hover(px,y0+282,250,58))||key(i?KeyCode::Backspace:KeyCode::Enter)){
                    gfx::confirm(!i);return;
                }
            }
            return;
        }
        auto p=gfx::current;
        static int focus=0;
        if(key(KeyCode::Arrow_Down))focus=(focus+2)%20;
        if(key(KeyCode::Arrow_Up))focus=(focus+18)%20;
        if(key(KeyCode::Arrow_Left)||key(KeyCode::Arrow_Right))focus^=1;
        auto button=[&](int i,const char* title,const char* value,bool enabled=true){
            const float px=x+32+(i%2)*380.f,py=y0+61+int(i/2)*44.f;
            const bool hot=enabled&&hover(px,py,364,43);
            canvas->AddRectFilled(pt(px,py),pt(px+364,py+43),hot?IM_COL32(53,66,79,255):IM_COL32(29,39,51,255),5*s);
            if(focus==i)canvas->AddRect(pt(px,py),pt(px+364,py+43),orange,5*s);
            label(px+14,py+15,16,enabled?milk:muted,title);
            label(px+268,py+14,16,enabled?orange:muted,value,true);
            if(enabled)arrow(px+344,py+23,1,milk);
            if(click&&hot)focus=i;
            return enabled&&((click&&hot)||(key(KeyCode::Enter)&&focus==i));
        };
        bool changed=true,custom=false;
        const bool rt=!gfx::raster;
        const char* bases[]={"1080p cap","Native","900p cap","720p cap","1440p cap"};
        const char* levels[]={"Low","Balanced","High"};
        const char* capNames[]={"60","90","120","144","240","Uncapped","80"};
        const char* distances[]={"90 m","180 m","300 m","Unlimited"};
        const char* percentages[]={"67%","75%","83%","100%","50%"};
        if(button(0,"Preset",gfx::names[p.preset]))p.select(p.preset==gfx::Custom?gfx::Performance:(p.preset+1)%3);
        else if(button(1,"Display",p.fullscreen?"Fullscreen":"Windowed",!gfx::recovery&&!Engine::IsHeadless()))p.fullscreen=!p.fullscreen;
        else if(button(2,"Frame cap",capNames[p.cap]))p.cap=gfx::next_cap[p.cap];
        else if(button(3,"Render scale",p.preset==gfx::Balanced?"75-83%":percentages[p.scale])){
            p.scale=(p.scale_for(garage.track)+1)%5;custom=true;
        }
        else if(button(4,"Reconstruction",gfx::reconstruction[gfx::appliedAA])){
            p.upscaler=(p.upscaler+1)%6;
            custom=true;
        }
        else if(button(5,"Grass distance",distances[p.grass])){p.grass=(p.grass+1)%4;custom=true;}
        else if(button(6,"Reflections",rt&&p.reflections?"Ray traced":"Off",rt)){p.reflections=!p.reflections;custom=true;}
        else if(button(7,"Local shadows",rt&&p.local?"Ray traced":"Standard",rt)){p.local=!p.local;custom=true;}
        else if(button(8,"Global illumination",rt&&p.gi?"Ray traced":"Standard",rt)){p.gi=!p.gi;custom=true;}
        else if(button(9,"Ray resolution",!rt?"Off":p.halfRays?"Half":"Auto",rt)){p.halfRays=!p.halfRays;custom=true;}
        else if(button(10,"Ambient occlusion",p.halfAO?"Half":"Auto")){p.halfAO=!p.halfAO;custom=true;}
        else if(button(11,"Water detail",levels[p.water])){p.water=(p.water+1)%3;custom=true;}
        else if(button(12,"Terrain detail",levels[p.terrain])){p.terrain=(p.terrain+1)%3;custom=true;}
        else if(button(13,"60 FPS setup","Apply"))p.economy();
        else if(button(14,"Restore defaults","Reset")){p=gfx::Profile{};if(gfx::recovery){p.select(gfx::Performance);p.upscaler=2;}}
        else if(button(15,"Surface textures",p.mapping?"Detailed":"Simple")){p.mapping=!p.mapping;custom=true;}
        else if(button(16,"Rain on lens",p.reducedLens?"Reduced":"Full"))p.reducedLens=!p.reducedLens;
        else if(button(17,"Render base",bases[gfx::recovery?3:p.base],!gfx::recovery))p.base=(p.base+1)%5;
        else if(button(18,"Distant detail",p.adaptive?"Adaptive":"Fixed",!gfx::recovery))p.adaptive=!p.adaptive;
        else if(button(19,"Last drive GPU p95",gfx::budget.p95<=0?"No sample":
                gfx::budget.p95>14?"Over 14 ms":"In budget",false)){}
        else changed=false;
        if(changed){
            // Taking control of one option must not change a floodlit
            // course from the active Balanced scale to 83%.
            if(custom){
                if(focus!=3)p.scale=p.scale_for(garage.track);
                p.preset=gfx::Custom;
            }
            gfx::change(p);
            return;
        }
        snprintf(text,sizeof(text),"INPUT  %dx%d (%d%%)    >    BASE  %dx%d    >    OUTPUT  %dx%d",
            gfx::internal_width,gfx::internal_height,gfx::effective_scale,
            gfx::base_width,gfx::base_height,gfx::output_width,gfx::output_height);
        label(x+32,y0+510,16,milk,text);
        snprintf(text,sizeof(text),"%s%s    /    %s    /    Requested %d%%%s",
            gfx::reconstruction[gfx::appliedAA],p.upscaler==gfx::appliedAA?"":" (fallback)",
            gfx::active_reflections?"RT reflections":"Environment reflections",gfx::scales[p.scale_for(garage.track)],gfx::base_width<gfx::output_width?" + output scale":"");
        label(x+32,y0+536,16,dim,text);
        label(x+32,y0+573,16,dim,"Arrows   Select      Enter   Change");
        label(x+32,y0+598,15,dim,p.adaptive?"Adaptive varies distant shadows and reflections.":"Fixed keeps your selected detail level.");
        const bool back=hover(x+528,y0+566,248,53);
        canvas->AddRectFilled(pt(x+528,y0+566),pt(x+776,y0+619),back?orange:panel,6*s);
        label(x+652,y0+584,17,milk,"G    /    BACK TO GARAGE",true);
        if((back&&click)||key(KeyCode::G)||key(KeyCode::Backspace)||key(KeyCode::Tab))gfx::editing=false;
        return;
    }
}
