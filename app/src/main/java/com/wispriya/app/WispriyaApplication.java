package com.wispriya.app;

import android.app.Application;

public final class WispriyaApplication extends Application {
    private Session session;

    Session session() {
        if (session == null) session = new Session(this);
        return session;
    }
}
