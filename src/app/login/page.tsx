"use client";

import { useEffect, useRef, useState, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { useLogin } from "@/app/components/hooks/useLogin";
import { saveAuth } from "@/app/components/services/storage";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEye, faEyeSlash, faUser, faLock } from "@fortawesome/free-solid-svg-icons";

export default function LoginPage() {
  const router = useRouter();
  const { login, loading } = useLogin();

  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const userRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    userRef.current?.focus();
  }, []);

  const handleLogin = async () => {
    if (!user || !pass) {
      setErrorMsg("กรุณากรอกข้อมูลให้ครบถ้วน");
      return;
    }

    try {
      setErrorMsg("");
      const data = await login(user, pass);
      if (data) {
        saveAuth(data);
        router.push("/documents");
      }
    } catch (error: any) {
      setErrorMsg(error?.response?.data?.message || "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !loading) handleLogin();
  };
  
  return (
    <div
      className={[
        "relative w-full overflow-hidden",
        // ✅ มือถือ: ใช้ svh กัน address bar/คีย์บอร์ดทำให้โดนตัด
        "min-h-[100svh] sm:min-h-screen",
        // ✅ มือถือ: จัดชิดบนเล็กน้อย ไม่ center จนล้น
        "flex items-start sm:items-center justify-center",
        // ✅ มือถือ: ลด padding รอบนอก
        "px-4 py-6 sm:py-10",
        // ✅ โทนมืด
        "bg-white dark:bg-slate-950 bg-cover bg-center",
      ].join(" ")}
    >
      {/* /////////////////////////////////
                   Background Layer
          /////////////////////////////////*/}
      <div className="absolute inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[#f5efe4] via-[#fbfaf7] to-[#ece1d1] dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 bg-fade" />
        <div className="absolute inset-0 bg-cover bg-center opacity-[0.14] dark:opacity-[0.10] bg-fade bg-zoom" />
        <div className="absolute inset-0 opacity-[0.14] dark:opacity-[0.12] bg-[radial-gradient(circle_at_1px_1px,rgba(60,40,20,0.18)_1px,transparent_0)] bg-[size:18px_18px] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.08)_1px,transparent_0)]" />

        {/* ///////////////////////////////
                    Animated Blobs
          /////////////////////////////////*/}
        <div className="blob blob-a absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full bg-[#e9caa0]/35 blur-[120px] dark:bg-indigo-500/10" />
        <div className="blob blob-b absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full bg-[#d18b34]/18 blur-[130px] dark:bg-amber-500/10" />
        <div className="blob blob-c absolute top-[28%] left-[55%] h-[420px] w-[420px] rounded-full bg-[#9fb7ff]/14 blur-[140px] dark:bg-sky-500/10" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(20,10,0,0.25)_120%)] opacity-55 dark:bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.55)_120%)] dark:opacity-70" />
      </div>

      {/* ///////////////////
              Login Card
         ///////////////////*/}
      <div className="relative z-10 w-full max-w-[420px] warp-in">
        <div
          className={[
            "relative overflow-hidden rounded-[2.25rem]",
            "border border-white/55 bg-white/72 backdrop-blur-2xl",
            "dark:border-slate-700/70 dark:bg-slate-900/65",
            "shadow-[0_28px_80px_rgba(25,15,5,0.20)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.45)]",
            // ✅ มือถือ: ลด padding ในการ์ด / Desktop เหมือนเดิม
            "px-5 py-6 sm:px-10 sm:py-10",
            "transform-gpu",
          ].join(" ")}
        >
          {/* ////////////////////////
                Decorative Elements
              ///////////////////////*/}
          <div className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-35 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.90),rgba(255,255,255,0)_55%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.14),rgba(255,255,255,0)_55%)]" />
          <div className="pointer-events-none absolute inset-0 rounded-[2.25rem] ring-1 ring-[#e7dccb]/80 dark:ring-white/10" />
          <div className="pointer-events-none absolute -top-24 left-[-30%] h-[220px] w-[260px] rotate-12 bg-white/35 dark:bg-white/10 blur-2xl shimmer" />

          {/* //////////////////////////
                  Header - Stagger 1
             /////////////////////////*/}
          <div className="relative text-center mb-6 sm:mb-8">
            <div className="zoom-3d inline-flex items-center justify-center gap-2 rounded-full border border-[#ecdcc8] bg-white/70 px-3 sm:px-4 py-1 text-[10px] sm:text-[11px] font-bold tracking-widest text-[#7a654e] shadow-sm dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
              Smart Document System
            </div>

            <h1 className="mt-3 sm:mt-4 text-3xl sm:text-5xl font-black tracking-tight text-[#2f241a] dark:text-slate-100 cursor-default flex justify-center overflow-hidden">
              <span className="slide-from-left">Sign</span>
              <span className="w-2 sm:w-3" />
              <span className="slide-from-right">in</span>
            </h1>

            <p className="zoom-3d stagger-1 py-2 sm:py-4 mt-1 sm:mt-2 tracking-widest text-[#7a654e] dark:text-slate-300 text-[12px] sm:text-[14px] font-medium">
              เข้าสู่ระบบเพื่อจัดการเอกสารของคุณ
            </p>

            <div className="mt-4 sm:mt-5 h-[1px] w-full bg-gradient-to-r from-transparent via-[#e7dccb] to-transparent dark:via-white/10" />
          </div>

          {/* /////////////////
                  Form Area
              /////////////////*/}
          <div className="relative space-y-4 sm:space-y-5">
            {/* /////////////////////////////////////
                     Username - Zoom 3D Stagger 2
                ////////////////////////////////////*/}
            <div className="zoom-3d stagger-2 space-y-2">
              <label className="text-[12px] sm:text-[13px] font-semibold text-[#3b2a1d] dark:text-slate-200 ml-1">
                Username / Email
              </label>

              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8a7357] dark:text-slate-400 group-focus-within:text-[#c88a41] transition-colors">
                  <FontAwesomeIcon icon={faUser} className="w-4 h-4" />
                </div>

                <input
                  ref={userRef}
                  type="text"
                  value={user}
                  onChange={(e) => {
                    setUser(e.target.value);
                    if (errorMsg) setErrorMsg("");
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="กรอกชื่อผู้ใช้งาน"
                  className={[
                    "w-full rounded-2xl bg-white border border-[#e5d6b8] text-[#2E1D0E] placeholder:text-[#a28c70] outline-none transition-all",
                    "dark:bg-slate-900/60 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400",
                    "focus:border-[#c88a41] focus:ring-4 focus:ring-[#c88a41]/10 dark:focus:ring-[#c88a41]/20",
                    // ✅ มือถือ: ลดความสูงช่องกรอก
                    "py-3 sm:py-4 pl-12 pr-4",
                    "text-[14px] sm:text-[16px]",
                  ].join(" ")}
                />
              </div>
            </div>

            {/* /////////////////////////////////////
                    Password - Zoom 3D Stagger 3
                /////////////////////////////////////*/}
            <div className="zoom-3d stagger-3 space-y-2">
              <label className="text-[12px] sm:text-[13px] font-semibold text-[#3b2a1d] dark:text-slate-200 ml-1">
                Password
              </label>

              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8a7357] dark:text-slate-400 group-focus-within:text-[#c88a41] transition-colors">
                  <FontAwesomeIcon icon={faLock} className="w-4 h-4" />
                </div>

                <input
                  type={showPass ? "text" : "password"}
                  value={pass}
                  onChange={(e) => {
                    setPass(e.target.value);
                    if (errorMsg) setErrorMsg("");
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="กรอกรหัสผ่าน"
                  className={[
                    "w-full rounded-2xl bg-white border border-[#e5d6b8] text-[#2E1D0E] placeholder:text-[#a28c70] outline-none transition-all",
                    "dark:bg-slate-900/60 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400",
                    "focus:border-[#c88a41] focus:ring-4 focus:ring-[#c88a41]/10 dark:focus:ring-[#c88a41]/20",
                    // ✅ มือถือ: ลดความสูงช่องกรอก
                    "py-3 sm:py-4 pl-12 pr-12",
                    "text-[14px] sm:text-[16px]",
                  ].join(" ")}
                />

                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8a7357] dark:text-slate-400 hover:text-[#5C4632] dark:hover:text-slate-200 transition-colors"
                  aria-label="Toggle password visibility"
                >
                  <FontAwesomeIcon icon={showPass ? faEyeSlash : faEye} className="w-4 h-4" />
                </button>
              </div>

              <div className="text-[10px] sm:text-[11px] text-[#8a7357] dark:text-slate-400 ml-1">
                กด <b className="text-[#3b2a1d] dark:text-slate-100">Enter</b> เพื่อเข้าสู่ระบบ
              </div>
            </div>

            {/* /////////////////////
                     Error Message
                /////////////////////*/}
            {errorMsg && (
              <div className="shake text-[13px] sm:text-sm text-red-700 dark:text-rose-200 bg-red-50 dark:bg-rose-500/10 border border-red-100 dark:border-rose-500/20 py-3 px-4 rounded-2xl text-center">
                {errorMsg}
              </div>
            )}

            {/* ////////////////////////////////////////////
                      Login Button - Zoom 3D Stagger 4
                ////////////////////////////////////////////*/}
            <div className="zoom-3d stagger-4 pt-1 sm:pt-2">
              <button
                onClick={handleLogin}
                disabled={loading}
                className={[
                  "w-full rounded-2xl font-extrabold tracking-wide",
                  "text-[#fffaf2] shadow-lg shadow-[#5C4632]/18",
                  "bg-gradient-to-b from-[#5C4632] to-[#3d2f22]",
                  "hover:brightness-110 active:scale-[0.98]",
                  "transition-all duration-300 transform-gpu",
                  "disabled:opacity-70 disabled:cursor-not-allowed",
                  // ✅ มือถือ: ลดความสูงปุ่ม
                  "py-3 sm:py-4",
                  "text-[14px] sm:text-[16px]",
                ].join(" ")}
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>กำลังตรวจสอบ...</span>
                  </div>
                ) : (
                  "เข้าสู่ระบบ"
                )}
              </button>
            </div>

            {/*//////////////////////////////////
                  Footer - Zoom 3D Stagger 5
              //////////////////////////////////*/}
            <p className="zoom-3d stagger-5 pt-2 sm:pt-3 text-center text-[11px] sm:text-[12px] text-[#9b856a] dark:text-slate-400 font-semibold">
              &copy; I-DOC. All rights reserved.
            </p>
          </div>
        </div>
      </div>

      {/*/////////////////////////////////////////////////
              Final Optimized Animations Style Block
        //////////////////////////////////////////////////*/}
      <style
        dangerouslySetInnerHTML={{
          __html: `
          @media (prefers-reduced-motion: reduce) {
            .warp-in, .blob, .shimmer, .bg-fade, .bg-zoom, .shake, .zoom-3d, .doc-world-container { animation: none !important; }
          }

          /* 1. Sign in Animations (ช้าลง + แก้หางตัว g) */
          @keyframes slideFromLeft {
            0% { opacity: 0; transform: translateX(-80px); filter: blur(5px); }
            100% { opacity: 1; transform: translateX(0); filter: blur(0); }
          }
          @keyframes slideFromRight {
            0% { opacity: 0; transform: translateX(80px); filter: blur(5px); }
            100% { opacity: 1; transform: translateX(0); filter: blur(0); }
          }

          .slide-from-left {
            animation: slideFromLeft 1.8s cubic-bezier(0.16, 1, 0.3, 1) both;
            animation-delay: 400ms;
            display: inline-block;
            padding-bottom: 0.15em;
            overflow: visible !important;
          }
          .slide-from-right {
            animation: slideFromRight 1.8s cubic-bezier(0.16, 1, 0.3, 1) both;
            animation-delay: 400ms;
          }

          /* 2. Fake 3D Zoom In Animation */
          @keyframes zoom3DIn {
            0% { opacity: 0; transform: scale(1.5) translateY(20px); filter: blur(10px); }
            100% { opacity: 1; transform: scale(1) translateY(0); filter: blur(0); }
          }
          .zoom-3d {
            animation: zoom3DIn 1s cubic-bezier(0.16, 1, 0.3, 1) both;
          }

          /* 3. Stagger Delays (ให้เริ่มหลังจาก Sign in วิ่งมาเจอกัน) */
          .stagger-1 { animation-delay: 1.4s; }
          .stagger-2 { animation-delay: 1.6s; }
          .stagger-3 { animation-delay: 1.8s; }
          .stagger-4 { animation-delay: 2.0s; }
          .stagger-5 { animation-delay: 2.2s; }

          /* 4. โลกเอกสาร: หมุนช้าๆ + ตกลงมา */
          @keyframes worldFallAndRotate {
            0% { opacity: 0; transform: translateY(-100px) rotate(-45deg) scale(0.5); }
            60% { opacity: 1; transform: translateY(15px) rotate(10deg) scale(1.1); }
            100% { opacity: 1; transform: translateY(0) rotate(0deg) scale(1); }
          }
          @keyframes continuousSlowRotate {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }

          .doc-world-container {
            width: 70px;
            height: 70px;
            margin: 0 auto 15px auto;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            animation: worldFallAndRotate 2s cubic-bezier(0.22, 1, 0.36, 1) both;
          }
          .doc-world-circle {
            width: 100%;
            height: 100%;
            border-radius: 50%;
            border: 2px dashed #d6c4ae;
            position: absolute;
            animation: continuousSlowRotate 30s linear infinite;
          }
          .doc-icon {
            width: 22px;
            height: 30px;
            background: #fff;
            border: 1.5px solid #8a7357;
            border-radius: 3px;
            position: absolute;
            box-shadow: 2px 4px 8px rgba(0,0,0,0.08);
          }
          .doc-1 { transform: rotate(0deg) translate(28px); }
          .doc-2 { transform: rotate(120deg) translate(28px); }
          .doc-3 { transform: rotate(240deg) translate(28px); }

          /* ✅ Dark tune for optional doc-world (ไม่กระทบองค์ประกอบ) */
          html.dark .doc-world-circle { border-color: rgba(255,255,255,0.22); }
          html.dark .doc-icon { background: rgba(15,23,42,0.75); border-color: rgba(255,255,255,0.28); box-shadow: 2px 4px 10px rgba(0,0,0,0.35); }

          /* Background & Other Effects */
          @keyframes bgFade { 0% { opacity: 0; } 100% { opacity: 1; } }
          .bg-fade { animation: bgFade 1.2s ease-out both; }
          @keyframes bgZoom { 0%, 100% { transform: scale(1.02); } 50% { transform: scale(1.08); } }
          .bg-zoom { animation: bgZoom 20s ease-in-out infinite; }
          .blob-a { animation: blobFloatA 15s ease-in-out infinite; }
          @keyframes blobFloatA { 0%, 100% { transform: translate(0,0); } 50% { transform: translate(-25px, 20px); } }
          @keyframes shimmer { 0% { transform: translateX(-150%) rotate(12deg); } 100% { transform: translateX(250%) rotate(12deg); } }
          .shimmer { animation: shimmer 6s infinite linear; }
          @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
          .shake { animation: shake 250ms ease-in-out 2; }
          @keyframes warpIn { 0% { opacity: 0; transform: translateY(30px) scale(0.95); } 100% { opacity: 1; transform: translateY(0px) scale(1); } }
          .warp-in { animation: warpIn 1s cubic-bezier(0.16, 1, 0.3, 1) both; }
        `,
        }}
      />
    </div>
  );
}
