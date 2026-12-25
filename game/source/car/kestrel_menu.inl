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
    canvas->AddRectFilledMultiColor(pt(0,H-330),pt(W,H-170),fade,fade,shade,shade);
    canvas->AddRectFilledMultiColor(pt(0,H-170),pt(W,H),shade,shade,base,base);
    canvas->AddRectFilledMultiColor(pt(0,0),pt(W,125),dark,dark,fade,fade);
    for(int j=0;j<3;j++)slash(left+j*12.f,40,8,22,j==0?orange:milk);
    label(left+53,38,23,milk,"K E S T R E L");
    label(left+223,42,16,muted,"/    MOTORSPORT");
    label(W-169,43,15,milk,"S E L E C T    D R I V E",true);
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
    garage.model=(garage.model+change+3)%3;
    garage.course=(garage.course+kestrel::course_count+int(key(KeyCode::Arrow_Down)||key(KeyCode::S))-int(key(KeyCode::Arrow_Up)||key(KeyCode::W)))%kestrel::course_count;
    const auto& model=kestrel::models[garage.model];
    snprintf(text,sizeof(text),"GARAGE     /     0%d    OF    03",garage.model+1);
    label(left,y,15,orange,text);
    label(left-2,y+44,55,milk,model.name);
    label(left,y+112,16,dim,model.type);
    canvas->AddLine(pt(left,y+152),pt(left+320,y+152),line,1.4f*s);
    label(left,y+175,14,muted,"PEAK TORQUE");
    label(left+168,y+175,14,muted,"MASS");
    snprintf(text,sizeof(text),"%d Nm",model.torque); label(left,y+198,28,milk,text);
    snprintf(text,sizeof(text),"%d kg",model.kg); label(left+168,y+198,28,milk,text);
    for(int j=0;j<3;j++)
    {
        const float x=left+50.f*j;
        canvas->AddRectFilled(pt(x,y+258),pt(x+41,y+261),j==garage.model?orange:line);
        if(click && hover(x,y+243,46,30))garage.model=j;
    }
    if(garage.error)label(left,y+280,16,yellow,garage.error);
    const float span=(W-left*2-28)/3;
    label(left,H-254,15,milk,"C I R C U I T S");
    for(int j=0;j<kestrel::course_count;j++)
    {
        const float top=H-229+73.f*(j/3);
        const float x=left+(span+14)*(j%3);
        const bool over=hover(x,top,span,65);
        if(over && click)garage.course=j;
        const bool active=garage.course==j;
        canvas->AddRectFilled(pt(x,top),pt(x+span,top+65),active?IM_COL32(47,45,45,250):over?IM_COL32(42,53,67,250):panel,6*s);
        canvas->AddRect(pt(x,top),pt(x+span,top+65),active?orange:line,6*s,1.45f*s);
        outline(j,x+60,top+32,86,45,active?milk:muted,false);
        label(x+118,top+9,21,active?milk:dim,kestrel::courses[j].name);
        snprintf(text,sizeof(text),"%s    %.2f km",kestrel::courses[j].type,garage.routes[j].length*.001f);
        label(x+118,top+39,13,active?orange:muted,text);
    }
    label(left,H-53,15,dim,"A  /  D     Car         W  /  S     Circuit         F2     Return to garage");
    const float bx=W-left-268;
    const bool over=hover(bx,H-74,268,54);
    if(!World::IsLoadingFromFile() && ((click && over) || key(KeyCode::Enter)))garage.launch=true;
    canvas->AddRectFilled(pt(bx,H-74),pt(bx+268,H-20),over?IM_COL32(255,143,81,255):orange,5*s);
    const char* caption=garage.launch?"LOADING...":"START DRIVE";
    canvas->AddText(font,19*s,pt(bx+30,H-57),base,caption);
    canvas->AddText(font,14*s,pt(bx+175,H-54),base,"ENTER");
    arrow(bx+241,H-47,1,base);
    return;
}
if(garage.track || g.mode==car::ground::Mode::drive)
    {
        canvas->AddCircleFilled(pt(W-112,143),80*s,IM_COL32(5,10,19,135));
        outline(garage.track,W-112,143,112,123,milk,true);
    }
if(garage.track || (garage.running && g.mode==car::ground::Mode::drive))
{
    snprintf(text,sizeof(text),"LAP %02d     %02d:%05.2f",garage.laps+1,int(garage.elapsed)/60,std::fmod(garage.elapsed,60.f));
    label(28,79,18,milk,text);
    if(garage.laps && !g.damage.impacts){
        snprintf(text,sizeof(text),"LAST  %.2f s      BEST  %.2f s",garage.last,garage.best[garage.track][garage.mounted]);
        label(28,105,16,yellow,text);
    }
}
